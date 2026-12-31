'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const store = require('../lib/mysql-store');
const staffApp = require('../lib/staff-app');
const run = require('./mysql.cjs');
const origin = 'https://127.0.0.1';
const secret = crypto.randomBytes(32).toString('hex');

test('admin diagnostics identify mismatched publications without writing',async()=>{
  const check=require('./check-admin.cjs');
  const docs={source:'mysql',updatedAt:'1',collections:{photos:[]}};
  const get=async url=>{
    const u=new URL(url);
    if (u.pathname==='/sysadmin' || u.pathname==='/sysadmin/login') return new Response('<body data-account="staff">');
    return u.pathname==='/' ? new Response('Smart Tech') : Response.json(docs);
  };
  assert.ok((await check(get,async()=>docs)).every(c=>c.ok));
  assert.equal((await check(get,async()=>({...docs,updatedAt:'2'}))).at(-1).ok,false);
});

test('seed, localized SEO, invalid publication data and password hashing',async()=>{
  const docs=store.seed();
  for (const [name,value] of Object.entries(docs)) store.validate(name,value);
  assert.throws(()=>store.validate('users',[]));
  assert.throws(()=>store.validate('projects',[{id:'x'},{id:'x'}]));
  assert.throws(()=>store.validate('company',{logo:'javascript:alert(1)'}));
  assert.throws(()=>store.validate('photos',[{image:'data:text/html,hello'}]));
  assert.throws(()=>staffApp(origin,'short'));
  const hash=await store.passwordHash(secret);
  assert.equal(await store.passwordHash(secret,hash.split(':')[0]),hash);
  assert.notEqual(await store.passwordHash(secret),hash);
  for (const lang of ['hy','ru','en']) {
    docs.seo[lang].index.title='Live '+lang;
    const html=require('../lib/ssr-renderer').renderPageHtml('/?lang='+lang,{supabaseData:{collections:docs,updatedAt:'fixture'}});
    assert.ok(html.includes('Live '+lang));
  }
});

async function fixture(t,base='') {
  const app=require('express')();
  app.use(base || '/',staffApp(origin,secret,base));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  let cookie='',csrf='';
  return async (path,method='GET',data,headers={})=>{
    const response=await fetch('http://127.0.0.1:'+server.address().port+base+path,{
      method,headers:{origin,cookie,'content-type':'application/json','x-csrf-token':csrf,...headers},
      body:Buffer.isBuffer(data)?data:JSON.stringify(data)
    });
    if (response.headers.has('set-cookie')) cookie=response.headers.get('set-cookie').split(';')[0];
    if (path==='/session' && response.ok) csrf=(await response.clone().json()).csrf;
    return response;
  };
}
test('staff runtime denies anonymous, forged cookies and cross-origin requests',async t=>{
  const isolated=staffApp('https://sysadmin.smarttechllc.am',secret).listen(0,'127.0.0.1');
  await new Promise(resolve=>isolated.once('listening',resolve));
  t.after(()=>isolated.close());
  assert.equal((await fetch('http://127.0.0.1:'+isolated.address().port+'/login')).status,404);
  const call=await fixture(t);
  const page=await call('/');
  assert.ok(page.url.endsWith('/login'));
  const html=await page.text();
  assert.ok(html.includes('data-account="staff"') && !html.includes('id="workspace"'));
  assert.equal((await call('/src/sections/profile/sign-in.js')).status,200);
  assert.equal((await call('/inbox')).status,401);
  assert.equal((await call('/staff','GET',undefined,{cookie:'__Host-staff=bad.bad'})).status,401);
  assert.equal((await call('/login','POST',{},{origin:'https://other.example'})).status,403);
});

test('staff login fails closed on lookup and audit errors without leaking details',async t=>{
  const call = await fixture(t,'/sysadmin');
  const log = t.mock.method(console,'error',()=>{});
  const password = crypto.randomBytes(20).toString('hex');
  const row = {email:'fixture@example.test',password_hash:await store.passwordHash(password),privilege:'editor',generation:1};
  let lookup = true;
  t.mock.method(store,'db',()=>({execute:async sql=>{
    if (!lookup && sql.startsWith('SELECT')) return [[row]];
    throw Object.assign(Error(password),{code:lookup?'DB_CONFIG_MISSING':'ER_NO_SUCH_TABLE'});
  }}));
  for (const stage of ['lookup','audit']) {
    const response = await call('/login','POST',{login:'fixture',password});
    assert.equal(response.status,503);
    assert.equal(response.headers.has('set-cookie'),false);
    assert.deepEqual(await response.json(),{error:'Sign-in unavailable'});
    assert.deepEqual(log.mock.calls.at(-1).arguments,['[staff-login]',stage,lookup?'DB_CONFIG_MISSING':'ER_NO_SUCH_TABLE']);
    lookup = false;
  }
});

test('staff login accepts unique names and email and enforces session permissions',async t=>{
  const password = crypto.randomBytes(24).toString('hex');
  const email = 'editor@example.test';
  const row = {email,privilege:'editor',generation:1,password_hash:await store.passwordHash(password)};
  const rows = [row];
  const db = {async execute(sql,[value]) {
    if (sql.startsWith('INSERT INTO st_audit')) return [];
    if (sql.startsWith('UPDATE st_staff SET generation')) { row.generation++; return []; }
    assert.match(sql,/^SELECT \* FROM st_staff WHERE /);
    const short = sql.includes('SUBSTRING_INDEX');
    return [rows.filter(r=>(short ? r.email.split('@')[0] : r.email)===value)];
  }};
  t.mock.method(store,'db',()=>db);
  t.mock.method(store,'transaction',work=>work(db));
  const call = await fixture(t,'/sysadmin');
  assert.match(await (await call('')).text(),/data-staff-base="\/sysadmin"/);
  assert.equal((await call('/console.js')).status,401);
  assert.equal((await call('/login','POST',{},{origin:'https://other.test'})).status,403);
  const login = data=>call('/login','POST',{password,...data});
  assert.equal((await login({login:'unknown'})).status,401);
  assert.equal((await login({login:'editor',password:password+'x'})).status,401);
  assert.equal((await call('/session')).status,401);
  const result = await login({login:' editor '});
  assert.equal(result.status,204);
  const cookie = result.headers.get('set-cookie').split(';')[0];
  assert.match(result.headers.get('set-cookie'),/Path=\/sysadmin; .*HttpOnly; Secure; SameSite=Strict/);
  const panel = await (await call('')).text();
  assert.match(panel,/src="\/sysadmin\/console.js"/);
  assert.match(panel,/href="\/sysadmin\/panel.css"/);
  assert.equal((await call('/console.js')).status,200);
  assert.equal((await (await call('/session')).json()).role,'editor');
  assert.equal((await call('/staff')).status,403);
  assert.equal((await call('/logout','POST',{},{'x-csrf-token':''})).status,403);
  assert.equal((await call('/logout','POST',{})).status,204);
  assert.equal((await call('/session','GET',undefined,{cookie})).status,401);
  rows.push({...row,email:'editor@other.test',privilege:'disabled'});
  assert.equal((await login({login:'editor'})).status,401);
  assert.equal((await login({login:'editor@other.test'})).status,401);
  assert.equal((await login({login:email})).status,204);
  assert.equal((await login({email})).status,204);
});

test('empty local database migration, authentication, publication, role revocation and inbox',
  {skip:process.env.ST_TEST_DB!=='1'},async t=>{
    assert.match(process.env.DB_NAME,/^st_test_[a-z0-9_]+$/);
    assert.equal(process.env.DB_HOST,'127.0.0.1');
    t.after(store.close);
    assert.equal((await store.db().query('SHOW TABLES'))[0].length,0);
    await run('check');
    await run('migrate');
    await run('migrate');
    await run('import');
    await assert.rejects(run('import'),{code:'ER_DUP_ENTRY'});
    const email=process.env.ST_OWNER_EMAIL='owner@example.test';
    const password=process.env.ST_OWNER_PASSWORD=secret;
    await run('owner');
    const owner=await fixture(t);
    assert.equal((await owner('/login','POST',{email,password:password+'bad'})).status,401);
    const login=await owner('/login','POST',{email,password});
    assert.equal(login.status,204);
    assert.match(login.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);
    assert.equal((await owner('/session')).status,200);
    assert.ok((await (await owner('/')).text()).includes('id="workspace"'));
    const editor={email:'editor@example.test',password,privilege:'editor'};
    assert.equal((await owner('/staff','PUT',editor,{'x-csrf-token':'bad'})).status,403);
    assert.equal((await owner('/staff','PUT',editor)).status,204);
    const user=await fixture(t);
    assert.equal((await user('/login','POST',editor)).status,204);
    await user('/session');
    assert.equal((await user('/inbox')).status,403);
    assert.equal((await user('/staff')).status,403);
    const id=crypto.randomUUID();
    await store.db().execute('INSERT INTO st_members(id) VALUES(?)',[id]);
    assert.equal((await owner('/members/'+id,'PUT',{blocked:true})).status,204);
    assert.equal(await store.blocked(id),true);
    const photo=await require('sharp')({create:{width:8,height:8,channels:3,background:'red'}}).png().toBuffer();
    const upload=await user('/media','POST',photo,{'content-type':'image/png'});
    assert.equal(upload.status,200);
    const image=(await upload.json()).url;
    const doc=await (await user('/documents/company')).json();
    const before=await store.payload();
    doc.body.name='Փորձարկում';
    assert.equal((await user('/documents/company','PUT',doc)).status,204);
    assert.equal((await user('/documents/company','PUT',doc)).status,409);
    const after=await store.payload();
    assert.notEqual(after.updatedAt,before.updatedAt);
    assert.equal(after.collections.company.name,doc.body.name);
    if (!require('node:fs').existsSync(require('path').join(__dirname,'../.env'))) {
      process.env.PUBLIC_CONTENT_SOURCE='mysql';
      process.env.OPEN_BROWSER='0';
      const app=require('../server').listen(0,'127.0.0.1');
      await new Promise(resolve=>app.once('listening',resolve));
      t.after(()=>app.close());
      const get=path=>fetch('http://127.0.0.1:'+app.address().port+path);
      assert.equal((await get(image)).headers.get('content-type'),'image/webp');
      assert.equal((await (await get('/api/content')).json()).collections.company.name,doc.body.name);
      assert.equal((await get('/admin')).status,404);
      const photos=await (await user('/documents/photos')).json();
      photos.body.push({id:crypto.randomUUID(),image,title:'Sample',section:'projects'});
      assert.equal((await user('/documents/photos','PUT',photos)).status,204);
      assert.equal((await (await get('/api/album')).json()).photos[0].image,image);
      assert.ok((await (await get('/login')).text()).includes('data-account="public"'));
      assert.equal((await (await get('/api/status')).json()).version,'v'+require('../package.json').version);
      const posts=await (await user('/documents/seoArticles')).json();
      posts.body.push({...posts.body[0],slug:'new-post',titleHy:'New post',cover:image});
      assert.equal((await user('/documents/seoArticles','PUT',posts)).status,204);
      const article=await (await get('/blog/new-post')).text();
      assert.ok(article.includes('New post') && article.includes(image));
      assert.ok((await (await get('/sitemap.xml')).text()).includes('/blog/new-post'));
      const seo=await (await user('/documents/seo')).json();
      await (await get('/')).text();
      seo.body.hy.index.title='Live SQL title';
      assert.equal((await user('/documents/seo','PUT',seo)).status,204);
      assert.ok((await (await get('/')).text()).includes('Live SQL title'));
    }
    await store.inbox({id:'fixture',message:'private'});
    assert.equal((await (await owner('/inbox')).json()).length,1);
    assert.equal((await owner('/inbox/fixture','PUT',{handled:true})).status,204);
    assert.equal((await owner('/staff','PUT',{...editor,privilege:'disabled'})).status,204);
    assert.equal((await user('/session')).status,401);
    assert.equal((await owner('/logout','POST',{})).status,204);
    assert.equal((await owner('/session')).status,401);
    assert.equal((await store.db().query("SELECT id FROM st_audit WHERE action_name='publish' AND target='company'"))[0].length,1);
  });

test('mail composition with a local stream transport',async()=>{
  const mail=require('nodemailer').createTransport({streamTransport:true,buffer:true});
  const result=await mail.sendMail({from:'test@example.test',to:'fixture@example.test',subject:'Smart Tech',text:'Fixture'});
  assert.match(result.message.toString(),/Subject: Smart Tech/);
});
