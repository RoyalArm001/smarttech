'use strict';
const express = require('express');
const {rateLimit} = require('express-rate-limit');
const crypto = require('node:crypto');
const s = require('./mysql-store');
const {check,audit} = s;
const emailValid = email => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(email);
module.exports = function staffApp(origin,secret,base = '') {
  check(secret?.length >= 32 && /^https:\/\//.test(origin) && new URL(origin).origin === origin);
  const app = express();
  const staffHost = new URL(origin).hostname;
  const sign = value => crypto.createHmac('sha256',secret).update(base ? origin+base+':' : '').update(value).digest('hex');
  const equal = (a,b) => typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) &&
    crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
  const cookie = base ? '__Secure-smarttech-staff' : '__Host-staff';
  const flags = {secure:true,httpOnly:true,sameSite:'strict',path:base || '/'};
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    if (req.hostname?.toLowerCase() !== staffHost) return res.sendStatus(404);
    res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff'});
    if (req.method !== 'GET' && req.method !== 'HEAD') check(req.headers.origin === origin && (req.is('application/json') || (req.path==='/media' && req.is(['image/jpeg','image/webp','image/png']))),403);
    next();
  });
  const template = file => require('node:fs').readFileSync(require.resolve(file),'utf8')
    .replaceAll('src="/', 'src="'+base+'/').replaceAll('href="/', 'href="'+base+'/')
    .replace('<body ', '<body data-staff-base="'+base+'" ');
  const login = template('../pages/login.html').replace('data-account="public"', 'data-account="staff"');
  const panel = template('../admin/console.html');
  const showLogin = (req,res)=>res.type('html').send(login);
  app.get('/login',showLogin);
  for (const file of ['sign-in.js','sign-in.css','cyber-bg.js']) {
    const asset = '/src/sections/profile/'+file;
    app.get(asset,(req,res)=>res.sendFile(require('node:path').resolve(__dirname,'..'+asset)));
  }
  async function staff(email) {
    const [[row]] = await s.db().execute('SELECT * FROM st_staff WHERE email=?',[email]);
    return row;
  }
  async function resolveLogin(login) {
    if (emailValid(login)) return staff(login);
    check(/^[^@\s]+$/.test(login));
    // Include disabled accounts so a role change cannot resolve an ambiguous login.
    const [rows] = await s.db().execute(
      "SELECT * FROM st_staff WHERE SUBSTRING_INDEX(email,'@',1)=? LIMIT 2",[login]);
    return rows.length === 1 ? rows[0] : null;
  }
  app.post('/login',rateLimit({windowMs:900000,limit:10}),express.json({limit:'4kb'}),async(req,res)=>{
    const {login = req.body?.email,password} = req.body || {};
    check(typeof login === 'string' && login.length <= 254);
    const identifier = login.trim();
    check(typeof password === 'string' && password.length >= 14 && password.length <= 256);
    let stage = 'lookup';
    try {
      const row = await resolveLogin(identifier);
      stage = 'password';
      const hash = await s.passwordHash(password,row?.password_hash.split(':')[0]);
      stage = 'audit';
      if (!row || row.privilege === 'disabled' || !equal(hash,row.password_hash)) {
        await audit(s.db(),row?.email || identifier,'denied','login');
        return res.sendStatus(401);
      }
      await audit(s.db(),row.email,'login','staff');
      stage = 'session';
      const token = Buffer.from(JSON.stringify([row.email,row.generation,Date.now()+3600000,crypto.randomUUID()])).toString('base64url');
      res.cookie(cookie,token+'.'+sign(token),{...flags,maxAge:3600000}).sendStatus(204);
    } catch (err) {
      if (err.status === 400) throw err;
      const known = ['DB_CONFIG_MISSING','ENOTFOUND','ECONNREFUSED','ETIMEDOUT','ER_ACCESS_DENIED_ERROR',
        'ER_BAD_DB_ERROR','ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_TABLEACCESS_DENIED_ERROR'];
      console.error('[staff-login]',stage,known.includes(err.code) ? err.code : 'UNEXPECTED');
      res.status(503).json({error:'Sign-in unavailable'});
    }
  });
  app.use(async(req,res,next)=>{
    const [token,sig] = (req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||'').split('.');
    check(equal(sign(token),sig),401);
    const [email,generation,expires] = JSON.parse(Buffer.from(token,'base64url'));
    check(expires>Date.now(),401);
    const row = await staff(email);
    check(row && row.generation===generation && row.privilege!=='disabled',401);
    req.actor=email;
    req.role=row.privilege;
    req.csrf=sign('csrf:'+token);
    if (req.method!=='GET' && req.method!=='HEAD') check(equal(req.csrf,req.headers['x-csrf-token']),403);
    next();
  });
  for (const file of ['console.js','panel.css']) {
    app.get('/'+file,(req,res)=>res.sendFile(require('path').resolve(__dirname,'../admin',file)));
  }
  app.get('/',(req,res)=>res.type('html').send(panel));
  app.get('/session',(req,res)=>res.json({role:req.role,csrf:req.csrf,names:s.names}));
  app.post('/logout',async(req,res)=>{
    await s.transaction(async c=>{
      await c.execute('UPDATE st_staff SET generation=generation+1 WHERE email=?',[req.actor]);
      await audit(c,req.actor,'logout','staff');
    });
    res.clearCookie(cookie,flags).sendStatus(204);
  });
  const allow = role => (req,res,next)=>{
    check(['owner',role].includes(req.role),403);
    next();
  };
  app.post('/media',allow('editor'),express.raw({type:['image/jpeg','image/webp','image/png'],limit:'6mb'}),async(req,res)=>{
    const image = await require('sharp')(req.body,{limitInputPixels:24000000})
      .rotate().resize({width:2400,withoutEnlargement:true}).webp({quality:88}).toBuffer()
      .catch(()=>null);
    check(image && image.length < 3500000);
    const id = crypto.randomUUID();
    await s.transaction(async c=>{
      await c.execute('INSERT INTO st_media(id,image) VALUES(?,?)',[id,image]);
      await audit(c,req.actor,'upload',id);
    });
    res.json({url:'/media/'+id+'.webp'});
  });
  app.use(express.json({limit:'2mb'}));
  app.get('/members',allow('owner'),async(req,res)=>{
    res.json((await s.db().query('SELECT id,username,blocked FROM st_members ORDER BY username'))[0]);
  });
  app.put('/members/:id',allow('owner'),async(req,res)=>{
    check(/^[a-f0-9-]{36}$/i.test(req.params.id) && typeof req.body.blocked==='boolean');
    await s.transaction(async c=>{
      const [result]=await c.execute('UPDATE st_members SET blocked=? WHERE id=?',[req.body.blocked,req.params.id]);
      check(result.affectedRows,404);
      await audit(c,req.actor,req.body.blocked?'block':'unblock',req.params.id);
    });
    res.sendStatus(204);
  });
  app.get('/documents/:name',allow('editor'),async(req,res)=>{
    const [[row]]=await s.db().execute('SELECT body,revision FROM st_documents WHERE name=?',[req.params.name]);
    check(row,404);
    res.json({...row,body:s.decode(row.body)});
  });
  app.put('/documents/:name',allow('editor'),async(req,res)=>{
    const {name}=req.params;
    const {body,revision}=req.body;
    s.validate(name,body);
    await s.transaction(async c=>{
      const [[old]]=await c.execute('SELECT body,revision FROM st_documents WHERE name=? FOR UPDATE',[name]);
      check(old && old.revision===revision,409);
      await c.execute('UPDATE st_documents SET body=?,revision=revision+1 WHERE name=?',[JSON.stringify(body),name]);
      await audit(c,req.actor,'publish',name,s.decode(old.body));
    });
    res.sendStatus(204);
  });
  app.get('/inbox',allow('support'),async(req,res)=>{
    const offset=Number(req.query.offset || 0);
    check(Number.isSafeInteger(offset) && offset>=0);
    res.json((await s.db().query('SELECT * FROM st_inbox ORDER BY created_at DESC,id LIMIT 100 OFFSET ?',[offset]))[0]);
  });
  app.put('/inbox/:id',allow('support'),async(req,res)=>{
    check(typeof req.body.handled==='boolean');
    await s.transaction(async c=>{
      const [r]=await c.execute('UPDATE st_inbox SET handled=? WHERE id=?',[req.body.handled,req.params.id]);
      check(r.affectedRows,404);
      await audit(c,req.actor,req.body.handled?'resolve':'reopen',req.params.id);
    });
    res.sendStatus(204);
  });
  app.get('/staff',allow('owner'),async(req,res)=>res.json((await s.db().query('SELECT email,privilege FROM st_staff'))[0]));
  app.put('/staff',allow('owner'),async(req,res)=>{
    const {email,privilege,password}=req.body;
    check(emailValid(email) && ['editor','support','disabled'].includes(privilege));
    const hash=password ? await s.passwordHash(password) : null;
    await s.transaction(async c=>{
      const [[row]]=await c.execute('SELECT privilege FROM st_staff WHERE email=? FOR UPDATE',[email]);
      check(row?.privilege!=='owner',403);
      if (row) await c.execute('UPDATE st_staff SET privilege=?,password_hash=COALESCE(?,password_hash),generation=generation+1 WHERE email=?',[privilege,hash,email]);
      else {
        check(hash);
        await c.execute('INSERT INTO st_staff(email,password_hash,privilege) VALUES(?,?,?)',[email,hash,privilege]);
      }
      await audit(c,req.actor,privilege,email);
    });
    res.sendStatus(204);
  });
  app.use((err,req,res,next)=>{
    if (req.path==='/' && err.status===401) return base ? showLogin(req,res) : res.redirect('/login');
    res.status(err.status || 500).json({error:'Request failed'});
  });
  return app;
};

// Select one staff origin explicitly. Never use forwarded headers for routing.
module.exports.mount = function mount(app, origin, secret) {
  const site = 'https://smarttechllc.am';
  const legacy = 'https://sysadmin.smarttechllc.am';
  const matches = (req, expected) => {
    const host = (req.headers.host || '').toLowerCase();
    return 'https://'+host === expected || 'https://'+host === expected+':443';
  };
  const handler = (expected, base) => {
    const router = origin === expected && secret?.length >= 32
      ? module.exports(expected,secret,base) : null;
    return (req,res) => {
      if (!router) return res.status(503).set('Cache-Control','no-store').end();
      router(req,res);
    };
  };
  const legacyApp = handler(legacy,'');
  const mainApp = handler(site,'/sysadmin');
  app.use((req,res,next)=>matches(req,legacy) ? legacyApp(req,res) : next());
  app.use('/sysadmin',(req,res)=>matches(req,site) ? mainApp(req,res) : res.sendStatus(404));
};
