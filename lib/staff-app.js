'use strict';
const express = require('express');
const {rateLimit,ipKeyGenerator} = require('express-rate-limit');
const crypto = require('node:crypto');
const s = require('./mysql-store');
const {createReleaseManager} = require('./release-manager');
const {createSessionCipher,assertStrongSecret,timingSafeEqualString} = require('./staff-crypto');
const {check,audit} = s;
const emailValid = email => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(email);
const isPlainObject = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const knownLoginErrorCodes = new Set([
  'DB_CONFIG_MISSING','ENOTFOUND','ECONNREFUSED','ETIMEDOUT','ECONNRESET','EPIPE','EAI_AGAIN','EACCES','ENOENT',
  'ER_ACCESS_DENIED_ERROR','ER_DBACCESS_DENIED_ERROR','ER_SPECIFIC_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR','ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_TABLEACCESS_DENIED_ERROR',
  'ER_COLUMNACCESS_DENIED_ERROR','ER_NOT_SUPPORTED_AUTH_MODE','ER_CON_COUNT_ERROR','ER_USER_LIMIT_REACHED',
  'ER_DATA_TOO_LONG','PROTOCOL_CONNECTION_LOST','PROTOCOL_SEQUENCE_TIMEOUT',
  'ERR_CRYPTO_OPERATION_FAILED','ERR_CRYPTO_SCRYPT_INVALID_PARAMETER'
]);
const safeErrorCode = err => knownLoginErrorCodes.has(err?.code)
  ? err.code
  : (Number.isInteger(err?.errno) ? 'ERRNO_' + err.errno : 'UNEXPECTED');
const parseTrustProxy = value => {
  if (value === undefined || value === null || value === '' || value === false) return false;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === 'false') return false;
    if (trimmed === 'true') return true;
    return /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
  }
  return value;
};
module.exports = function staffApp(origin,secret,base = '',options = {}) {
  check(typeof origin === 'string' && /^https:\/\//.test(origin) && new URL(origin).origin === origin);
  assertStrongSecret(secret);
  const app = express();
  const trustProxy = parseTrustProxy(options.trustProxy !== undefined ? options.trustProxy : process.env.SMARTTECH_TRUST_PROXY);
  if (trustProxy !== false) app.set('trust proxy', trustProxy);
  const staffHost = new URL(origin).hostname;
  const cipher = createSessionCipher(secret, origin + base + ':staff-session-v2');
  const equal = timingSafeEqualString;
  const cookie = base ? '__Secure-smarttech-staff' : '__Host-staff';
  const flags = {secure:true,httpOnly:true,sameSite:'strict',path:base || '/'};
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    // Always verify the raw Host header (never X-Forwarded-Host, even when trust proxy is enabled).
    const rawHost = String(req.headers.host || '').trim().toLowerCase().replace(/:\d+$/, '');
    if (rawHost !== staffHost) return res.sendStatus(404);
    res.set({
      'Cache-Control':'no-store',
      'Pragma':'no-cache',
      'X-Robots-Tag':'noindex, nofollow',
      'X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'DENY',
      'Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      'Cross-Origin-Opener-Policy':'same-origin',
      'Cross-Origin-Resource-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' https: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'"
    });
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const validDelete = req.method === 'DELETE' && !req.headers['transfer-encoding'] &&
        (!req.headers['content-length'] || req.headers['content-length'] === '0');
      check(req.headers.origin === origin && (validDelete || req.is('application/json') || (req.path==='/media' && req.is(['image/jpeg','image/webp','image/png']))),403);
    }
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
  const loginLimiter = rateLimit({
    windowMs: 900000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { ip: false, xForwardedForHeader: false, trustProxy: false },
    keyGenerator: req => {
      const ip = req.ip || req.socket?.remoteAddress;
      return ip ? ipKeyGenerator(ip, 56) : 'passenger-local';
    }
  });
  const accountLoginLimiter = rateLimit({
    windowMs: 900000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    validate: { ip: false, xForwardedForHeader: false, trustProxy: false },
    keyGenerator: req => {
      const raw = req.body?.login ?? req.body?.email;
      const id = typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 254) : '';
      return id ? 'acct:' + id : 'acct:invalid';
    }
  });
  app.post('/login',loginLimiter,express.json({limit:'4kb'}),accountLoginLimiter,async(req,res)=>{
    check(isPlainObject(req.body));
    const {login = req.body.email,password} = req.body;
    check(typeof login === 'string' && login.length <= 254);
    const identifier = login.trim().toLowerCase();
    check(typeof password === 'string' && password.length >= 14 && password.length <= 256);
    let stage = 'lookup';
    try {
      const row = await resolveLogin(identifier);
      stage = 'password';
      const hashParts = typeof row?.password_hash === 'string' ? row.password_hash.split(':') : [];
      const salt = hashParts.length === 2 && hashParts[0] ? hashParts[0] : undefined;
      const hash = await s.passwordHash(password,salt);
      stage = 'audit';
      if (!row || row.privilege === 'disabled' || !equal(hash,row.password_hash)) {
        await audit(s.db(),row?.email || identifier,'denied','login');
        return res.sendStatus(401);
      }
      await audit(s.db(),row.email,'login','staff');
      stage = 'session';
      const token = cipher.seal([row.email,row.generation,Date.now()+3600000,crypto.randomUUID()]);
      res.cookie(cookie,token,{...flags,maxAge:3600000}).sendStatus(204);
    } catch (err) {
      if (err.status === 400) throw err;
      console.error('[staff-login]',stage,safeErrorCode(err));
      res.status(503).json({error:'Sign-in unavailable'});
    }
  });
  app.use(async(req,res,next)=>{
    const rawCookie = req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1) || '';
    let token = rawCookie;
    try { token = decodeURIComponent(rawCookie); } catch { token = ''; }
    const payload = cipher.open(token);
    check(payload,401);
    const [email,generation,expires] = payload;
    check(typeof email === 'string' && Number.isSafeInteger(generation) && expires>Date.now(),401);
    let row;
    try {
      row = await staff(email);
    } catch (err) {
      console.error('[staff-session]','lookup',safeErrorCode(err));
      return res.status(503).json({error:'Session check unavailable'});
    }
    check(row && row.generation===generation && row.privilege!=='disabled',401);
    req.actor=email;
    req.role=row.privilege;
    req.expires=expires;
    req.csrf=cipher.csrfToken(token);
    if (req.method!=='GET' && req.method!=='HEAD') check(cipher.verifyCsrf(token,req.headers['x-csrf-token']),403);
    next();
  });
  for (const file of ['console.js','cms-editor.js','panel.css']) {
    app.get('/'+file,(req,res)=>res.sendFile(require('path').resolve(__dirname,'../admin',file)));
  }
  app.get('/src/core/namespace.js',(req,res)=>res.sendFile(require('node:path').resolve(__dirname,'../src/core/namespace.js')));
  app.get('/img/icons/smarttech-favicon-32.png',(req,res)=>res.sendFile(require('node:path').resolve(__dirname,'../img/icons/smarttech-favicon-32.png')));
  app.get('/',(req,res)=>res.type('html').send(panel));
  app.get('/session',(req,res)=>res.json({role:req.role,actor:req.actor,expiresAt:req.expires,csrf:req.csrf,names:s.names}));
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
  app.get('/media',allow('editor'),async(req,res)=>{
    const [rows] = await s.db().query('SELECT id, OCTET_LENGTH(image) AS bytes, created_at FROM st_media ORDER BY created_at DESC, id LIMIT 500');
    res.json({items:rows.map(row=>({id:row.id,url:'/media/'+row.id+'.webp',bytes:Number(row.bytes || 0),createdAt:row.created_at}))});
  });
  app.get('/media/:id',allow('editor'),async(req,res)=>{
    if (!/^[a-f0-9-]{36}\.webp$/i.test(req.params.id)) return res.sendStatus(404);
    const [[row]] = await s.db().execute('SELECT image FROM st_media WHERE id=?',[req.params.id.slice(0,36)]);
    if (!row) return res.sendStatus(404);
    res.set({'Cache-Control':'private, max-age=3600','Content-Disposition':'inline; filename="media.webp"'}).type('image/webp').send(row.image);
  });
  app.delete('/media/:id',allow('editor'),async(req,res)=>{
    const id = String(req.params.id || '').replace(/\.webp$/i,'');
    check(/^[a-f0-9-]{36}$/i.test(id));
    const ref = '/media/'+id+'.webp';
    const [docs] = await s.db().query('SELECT name,body FROM st_documents');
    const usedIn = docs.filter(d => JSON.stringify(s.decode(d.body)).includes(ref)).map(d => d.name);
    if (usedIn.length) return res.status(409).json({error:'In use',usedIn});
    await s.transaction(async c=>{
      const [result] = await c.execute('DELETE FROM st_media WHERE id=?',[id]);
      check(result.affectedRows,404);
      await audit(c,req.actor,'delete-media',id);
    });
    res.sendStatus(204);
  });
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
    try {
      const [rows] = await s.db().query('SELECT id,username,email,full_name,avatar_url,role,employee_id,blocked FROM st_members ORDER BY COALESCE(username,email,id)');
      return res.json(rows);
    } catch (err) {
      if (err?.code === 'ER_BAD_FIELD_ERROR') {
        return res.json((await s.db().query('SELECT id,username,blocked FROM st_members ORDER BY username'))[0]);
      }
      throw err;
    }
  });
  app.post('/members',allow('owner'),async(req,res)=>{
    check(isPlainObject(req.body));
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const username = typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const role = ['member','manager','admin'].includes(req.body.role) ? req.body.role : 'member';
    const employeeId = typeof req.body.employeeId === 'string' && req.body.employeeId.trim() ? req.body.employeeId.trim().slice(0,90) : null;
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim().slice(0,180) : '';
    check(emailValid(email) && /^[a-z0-9][a-z0-9._-]{2,79}$/.test(username) && password.length >= 8);
    const hash = await s.memberPasswordHash(password);
    const id = crypto.randomUUID();
    await s.transaction(async c=>{
      await c.execute(
        'INSERT INTO st_members(id,username,email,password_hash,full_name,role,employee_id,blocked) VALUES(?,?,?,?,?,?,?,0)',
        [id, username, email, hash, fullName || username, role, employeeId]
      );
      await audit(c, req.actor, 'create-member', email);
    });
    res.status(201).json({id});
  });
  app.put('/members/:id',allow('owner'),async(req,res)=>{
    check(isPlainObject(req.body) && /^[a-f0-9-]{36}$/i.test(req.params.id));
    if (typeof req.body.blocked === 'boolean' && Object.keys(req.body).length === 1) {
      await s.transaction(async c=>{
        const [result]=await c.execute('UPDATE st_members SET blocked=? WHERE id=?',[req.body.blocked,req.params.id]);
        check(result.affectedRows,404);
        await audit(c,req.actor,req.body.blocked?'block':'unblock',req.params.id);
      });
      return res.sendStatus(204);
    }
    const email = req.body.email !== undefined ? String(req.body.email || '').trim().toLowerCase() : undefined;
    const username = req.body.username !== undefined ? String(req.body.username || '').trim().toLowerCase() : undefined;
    if (email !== undefined) check(emailValid(email));
    if (username !== undefined) check(/^[a-z0-9][a-z0-9._-]{2,79}$/.test(username));
    const role = req.body.role !== undefined ? (['member','manager','admin'].includes(req.body.role) ? req.body.role : 'member') : undefined;
    const employeeId = req.body.employeeId !== undefined ? (String(req.body.employeeId || '').trim().slice(0,90) || null) : undefined;
    const fullName = req.body.fullName !== undefined ? String(req.body.fullName || '').trim().slice(0,180) : undefined;
    const blocked = req.body.blocked !== undefined ? Boolean(req.body.blocked) : undefined;
    const hash = req.body.password ? await s.memberPasswordHash(String(req.body.password)) : null;
    await s.transaction(async c=>{
      const [[cur]] = await c.execute('SELECT * FROM st_members WHERE id=? FOR UPDATE',[req.params.id]);
      check(cur,404);
      await c.execute(
        'UPDATE st_members SET email=?,username=?,role=?,employee_id=?,full_name=?,blocked=?,password_hash=COALESCE(?,password_hash),generation=generation+? WHERE id=?',
        [
          email !== undefined ? email : cur.email,
          username !== undefined ? username : cur.username,
          role !== undefined ? role : (cur.role || 'member'),
          employeeId !== undefined ? employeeId : cur.employee_id,
          fullName !== undefined ? fullName : cur.full_name,
          blocked !== undefined ? (blocked ? 1 : 0) : cur.blocked,
          hash,
          hash || blocked ? 1 : 0,
          req.params.id
        ]
      );
      await audit(c, req.actor, 'update-member', email || cur.email || req.params.id);
    });
    res.sendStatus(204);
  });
  app.delete('/members/:id',allow('owner'),async(req,res)=>{
    check(/^[a-f0-9-]{36}$/i.test(req.params.id));
    await s.transaction(async c=>{
      const [result] = await c.execute('DELETE FROM st_members WHERE id=?',[req.params.id]);
      check(result.affectedRows,404);
      await audit(c, req.actor, 'delete-member', req.params.id);
    });
    res.sendStatus(204);
  });
  app.get('/documents/:name',allow('editor'),async(req,res)=>{
    const [[row]]=await s.db().execute('SELECT body,revision FROM st_documents WHERE name=?',[req.params.name]);
    check(row,404);
    res.json({...row,body:s.decode(row.body)});
  });
  app.put('/documents/:name',allow('editor'),async(req,res)=>{
    check(isPlainObject(req.body));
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
    check(isPlainObject(req.body) && typeof req.body.handled==='boolean');
    await s.transaction(async c=>{
      const [r]=await c.execute('UPDATE st_inbox SET handled=? WHERE id=?',[req.body.handled,req.params.id]);
      check(r.affectedRows,404);
      await audit(c,req.actor,req.body.handled?'resolve':'reopen',req.params.id);
    });
    res.sendStatus(204);
  });
  app.get('/staff',allow('owner'),async(req,res)=>res.json((await s.db().query('SELECT email,privilege FROM st_staff'))[0]));
  app.put('/staff',allow('owner'),async(req,res)=>{
    check(isPlainObject(req.body));
    const {privilege,password}=req.body;
    const email=typeof req.body.email==='string' ? req.body.email.trim().toLowerCase() : '';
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
  const updates = options.releaseManager || createReleaseManager();
  app.get('/updates',allow('owner'),async(req,res)=>{
    const status = await updates.getStatus({fetchRemote:req.query.check==='1'});
    let history = [];
    let dbStats = null;
    try {
      const [rows] = await s.db().query(
        "SELECT actor, action_name, target, created_at FROM st_audit WHERE action_name IN ('update','restart','auto-update') ORDER BY id DESC LIMIT 15"
      );
      history = rows;
      const [tableStats] = await s.db().query(
        "SELECT table_name AS name, table_rows AS rowCount, ROUND((data_length + index_length) / 1024 / 1024, 2) AS sizeMb FROM information_schema.TABLES WHERE table_schema = DATABASE() AND table_name LIKE 'st\\_%' ORDER BY table_name"
      );
      if (Array.isArray(tableStats) && tableStats.length) {
        const totalMb = tableStats.reduce((sum, r) => sum + Number(r.sizeMb || 0), 0);
        dbStats = { totalMb: Number(totalMb.toFixed(2)), tables: tableStats };
      }
    } catch {}
    res.json({...status, history, dbStats});
  });
  app.put('/updates/policy',allow('owner'),async(req,res)=>{
    check(isPlainObject(req.body) && typeof req.body.autoUpdate === 'boolean');
    const policy = updates.setPolicy(req.body.autoUpdate, req.actor);
    await s.transaction(c=>audit(c, req.actor, 'auto-update', policy.autoUpdate ? 'enabled' : 'disabled'));
    res.json(policy);
  });
  app.post('/updates/apply',allow('owner'),async(req,res)=>{
    try {
      const result = await updates.applyUpdate();
      if (result.updated || result.recovered) {
        await s.transaction(c=>audit(c, req.actor, 'update', (result.tag || 'recovered') + '@' + String(result.to || '').slice(0,12)));
      }
      res.json(result);
    } catch (err) {
      if (err.safe) return res.status(err.status || 409).json({error:err.message});
      throw err;
    }
  });
  app.post('/updates/restart',allow('owner'),async(req,res)=>{
    try {
      const result = updates.requestRestart();
      await s.transaction(c=>audit(c, req.actor, 'restart', 'passenger'));
      res.json({ok:true,...result});
    } catch (err) {
      if (err.safe) return res.status(err.status || 500).json({error:err.message});
      throw err;
    }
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
  const normalizedOrigin = String(origin || '').trim().replace(/\/+$/, '');
  const trustProxy = app.get('trust proxy');
  const matches = (req, expected) => {
    const host = (req.headers.host || '').toLowerCase();
    return 'https://'+host === expected || 'https://'+host === expected+':443';
  };
  const validSecret = typeof secret === 'string' && secret.length >= 32 && new Set(secret).size >= 8;
  const handler = (expected, base) => {
    const router = normalizedOrigin === expected && validSecret
      ? module.exports(expected,secret,base,{trustProxy}) : null;
    const reason = !validSecret ? 'SESSION_SECRET_INVALID' : 'STAFF_ORIGIN_MISMATCH';
    return (req,res) => {
      if (!router) {
        console.error('[staff-mount]', base || '/', reason);
        return res.status(503).set('Cache-Control','no-store').end();
      }
      router(req,res);
    };
  };
  const legacyApp = handler(legacy,'');
  const mainApp = handler(site,'/sysadmin');
  app.use((req,res,next)=>matches(req,legacy) ? legacyApp(req,res) : next());
  app.use('/sysadmin',(req,res)=>matches(req,site) ? mainApp(req,res) : res.sendStatus(404));
};
