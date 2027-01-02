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
  assert.throws(()=>staffApp(origin,'a'.repeat(40)));
  await assert.rejects(()=>store.passwordHash('1'.repeat(20)));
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
  assert.match(cookie,/^__Secure-smarttech-staff=v2\./);
  assert.equal(cookie.includes('editor'),false);
  const panel = await (await call('')).text();
  assert.match(panel,/src="\/sysadmin\/console\.js"/);
  assert.match(panel,/src="\/sysadmin\/cms-editor\.js"/);
  assert.match(panel,/src="\/sysadmin\/src\/core\/namespace\.js"/);
  assert.match(panel,/href="\/sysadmin\/panel\.css"/);
  assert.match(panel,/id="workspace-cms"/);
  assert.match(panel,/id="workspace-media"/);
  assert.match(panel,/id="workspace-album"/);
  assert.match(panel,/id="workspace-inbox"/);
  assert.match(panel,/id="workspace-staff"/);
  assert.equal((await call('/console.js')).status,200);
  assert.equal((await call('/cms-editor.js')).status,200);
  assert.equal((await call('/src/core/namespace.js')).status,200);
  assert.equal((await call('/img/icons/smarttech-favicon-32.png')).status,200);
  const sessJson = await (await call('/session')).json();
  assert.equal(sessJson.role,'editor');
  assert.equal(sessJson.actor,email);
  assert.ok(sessJson.expiresAt > Date.now());
  assert.equal((await call('/staff')).status,403);
  assert.equal((await call('/logout','POST',{},{'x-csrf-token':''})).status,403);
  assert.equal((await call('/logout','POST',{})).status,204);
  assert.equal((await call('/session','GET',undefined,{cookie})).status,401);
  rows.push({...row,email:'editor@other.test',privilege:'disabled'});
  assert.equal((await login({login:'editor'})).status,401);
  assert.equal((await login({login:'editor@other.test'})).status,401);
  assert.equal((await login({login:email})).status,204);
  assert.equal((await login({login:' Editor@Example.Test '})).status,204);
  assert.equal((await login({email})).status,204);
});

test('staff login handles proxy headers, trailing origin slash, malformed hashes and expanded DB error codes',async t=>{
  const log = t.mock.method(console,'error',()=>{});
  const password = crypto.randomBytes(20).toString('hex');
  const badRow = {email:'broken@example.test',password_hash:'malformed-no-colon',privilege:'editor',generation:1};
  let mode = 'malformed';
  t.mock.method(store,'db',()=>({execute:async sql=>{
    if (sql.startsWith('INSERT INTO st_audit')) return [];
    if (mode === 'malformed') return [[badRow]];
    throw Object.assign(Error('denied'),{code:'ER_DBACCESS_DENIED_ERROR',errno:1044});
  }}));
  const app = require('express')();
  app.set('trust proxy', 1);
  staffApp.mount(app, 'https://smarttechllc.am/', secret);
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const http = require('node:http');
  const send = (method, route, headers, body) => new Promise((resolve,reject)=>{
    const req = http.request({hostname:'127.0.0.1',port:server.address().port,method,path:route,headers},res=>{
      let data=''; res.on('data',c=>data+=c); res.on('end',()=>resolve({status:res.statusCode,body:data}));
    });
    req.on('error',reject);
    if (body) req.write(body);
    req.end();
  });
  // Spoofed X-Forwarded-Host must still be rejected even with trust proxy enabled.
  const spoofed = await send('GET','/sysadmin',{host:'evil.example','x-forwarded-host':'smarttechllc.am'});
  assert.equal(spoofed.status,404);
  // Trailing slash in STAFF_ORIGIN must still mount /sysadmin.
  const page = await send('GET','/sysadmin',{host:'smarttechllc.am','x-forwarded-for':'203.0.113.10'});
  assert.equal(page.status,200);
  // Malformed password hash must fail closed with 401 and no express-rate-limit ValidationError logs.
  const r1 = await send('POST','/sysadmin/login',{
    host:'smarttechllc.am',origin:'https://smarttechllc.am','content-type':'application/json','x-forwarded-for':'203.0.113.10'
  },JSON.stringify({login:'broken@example.test',password}));
  assert.equal(r1.status,401);
  assert.equal(log.mock.calls.length,0);
  // ER_DBACCESS_DENIED_ERROR must be reported cleanly (not UNEXPECTED).
  mode = 'dbaccess';
  const r2 = await send('POST','/sysadmin/login',{
    host:'smarttechllc.am',origin:'https://smarttechllc.am','content-type':'application/json','x-forwarded-for':'203.0.113.11'
  },JSON.stringify({login:'broken@example.test',password}));
  assert.equal(r2.status,503);
  assert.deepEqual(log.mock.calls.at(-1).arguments,['[staff-login]','lookup','ER_DBACCESS_DENIED_ERROR']);
});

test('loadEnvFile parses BOM, export prefix, quotes, unquoted # passwords and inline comments consistently',()=>{
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const {parseEnvLine, loadEnvFile} = require('../lib/load-env');
  assert.deepEqual(parseEnvLine('\uFEFFDB_HOST=localhost # local db'),{key:'DB_HOST',value:'localhost'});
  assert.deepEqual(parseEnvLine('export DB_USER=smarttech_user'),{key:'DB_USER',value:'smarttech_user'});
  assert.deepEqual(parseEnvLine('DB_PASSWORD="pass#123" # quoted'),{key:'DB_PASSWORD',value:'pass#123'});
  assert.deepEqual(parseEnvLine("DB_PASSWORD='raw#456'"),{key:'DB_PASSWORD',value:'raw#456'});
  assert.deepEqual(parseEnvLine('DB_PASSWORD=unquoted#789'),{key:'DB_PASSWORD',value:'unquoted#789'});
  const tmp = path.join(os.tmpdir(),'st-load-env-'+process.pid+'.env');
  fs.writeFileSync(tmp,'\uFEFFST_TEST_A=fromfile\nST_TEST_B=fromfile\n','utf8');
  process.env.ST_TEST_A = '   ';
  process.env.ST_TEST_B = 'existing';
  try {
    loadEnvFile(tmp);
    assert.equal(process.env.ST_TEST_A,'fromfile');
    assert.equal(process.env.ST_TEST_B,'existing');
  } finally {
    delete process.env.ST_TEST_A;
    delete process.env.ST_TEST_B;
    fs.unlinkSync(tmp);
  }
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
      for (const route of ['/new1','/new2']) {
        const page=await get(route);
        assert.equal(page.status,200);
        assert.match(page.headers.get('x-robots-tag'),/noindex/);
        assert.equal(page.headers.get('cache-control'),'no-store');
        assert.ok((await page.text()).includes(doc.body.name));
      }
      for (const asset of ['style.css','controls.js','building.webp','hy.woff2','latin.woff2']) {
        const response=await get('/src/previews/'+asset);
        assert.equal(response.status,200);
        if (asset.endsWith('.woff2')) assert.equal(response.headers.get('content-type'),'font/woff2');
        await response.arrayBuffer();
      }
      const contacts=await (await user('/documents/contacts')).json();
      const previousEmail=contacts.body.email;
      contacts.body.email='published@example.test';
      assert.equal((await user('/documents/contacts','PUT',contacts)).status,204);
      for (const route of ['/new1','/new2']) {
        const refreshed=await (await get(route)).text();
        assert.ok(refreshed.includes(contacts.body.email) && !refreshed.includes(previousEmail));
      }
      assert.doesNotMatch(await (await get('/sitemap.xml')).text(),/\/new[12]\b/);
      assert.doesNotMatch(await (await get('/')).text(),/\/src\/previews\//);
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

test('staff media list, preview and safe delete protect referenced images',async t=>{
  const password = crypto.randomBytes(20).toString('hex');
  const email = 'editor@example.test';
  const row = {email,privilege:'editor',generation:1,password_hash:await store.passwordHash(password)};
  const mediaId = crypto.randomUUID();
  const unusedId = crypto.randomUUID();
  const sampleWebp = Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8 ');
  const mediaMap = new Map([
    [mediaId, { id: mediaId, image: sampleWebp, created_at: new Date() }],
    [unusedId, { id: unusedId, image: sampleWebp, created_at: new Date() }]
  ]);
  const docs = [{ name: 'company', body: JSON.stringify({ logo: '/media/' + mediaId + '.webp' }) }];
  const db = {
    async query(sql) {
      if (sql.startsWith('SELECT id, OCTET_LENGTH(image)')) {
        return [[...mediaMap.values()].map(m => ({ id: m.id, bytes: m.image.length, created_at: m.created_at }))];
      }
      if (sql.startsWith('SELECT name,body FROM st_documents')) return [docs];
      throw new Error('Unexpected query: ' + sql);
    },
    async execute(sql, params) {
      if (sql.startsWith('SELECT * FROM st_staff WHERE email=')) return [[row]];
      if (sql.startsWith('INSERT INTO st_audit')) return [];
      if (sql.startsWith('SELECT image FROM st_media WHERE id=')) {
        const m = mediaMap.get(params[0]);
        return [m ? [{ image: m.image }] : []];
      }
      if (sql.startsWith('DELETE FROM st_media WHERE id=')) {
        const deleted = mediaMap.delete(params[0]);
        return [{ affectedRows: deleted ? 1 : 0 }];
      }
      throw new Error('Unexpected execute: ' + sql);
    }
  };
  t.mock.method(store,'db',()=>db);
  t.mock.method(store,'transaction',work=>work(db));
  const call = await fixture(t,'/sysadmin');
  assert.equal((await call('/login','POST',{email,password})).status,204);
  await call('/session');

  const list = await call('/media');
  assert.equal(list.status,200);
  assert.equal((await list.json()).items.length,2);

  const preview = await call('/media/' + mediaId + '.webp');
  assert.equal(preview.status,200);
  assert.equal(preview.headers.get('content-type'),'image/webp');

  const blocked = await call('/media/' + mediaId, 'DELETE');
  assert.equal(blocked.status,409);
  assert.deepEqual((await blocked.json()).usedIn,['company']);
  assert.ok(mediaMap.has(mediaId));

  const removed = await call('/media/' + unusedId, 'DELETE', undefined, {'content-type':''});
  assert.equal(removed.status,204);
  assert.ok(!mediaMap.has(unusedId));
});

test('image migration converts local/remote assets to deterministic st_media rows and rewrites st_documents idempotently',async()=>{
  const migrator = require('./migrate-images-to-mysql.cjs');
  assert.equal(migrator.isImageReference('/img/smart-tech.png'),true);
  assert.equal(migrator.isImageReference('/src/assets/brand/logo-smarttech.svg'),true);
  assert.equal(migrator.isImageReference('https://aoeqjlvtncxblkhvqmeu.supabase.co/storage/v1/object/public/project-images/a.jpg'),true);
  assert.equal(migrator.isImageReference('/media/12345678-1234-5234-8234-1234567890ab.webp'),false);
  assert.equal(migrator.isImageReference('https://smarttechllc.am/projects'),false);

  const seed = store.seed();
  const docs = new Map([
    ['company', { body: { ...seed.company, logo: '/src/assets/brand/logo-smarttech.svg', heroImage: '/img/smart-tech.png' }, revision: 1 }],
    ['seoArticles', { body: seed.seoArticles.map((a, i) => i === 0 ? { ...a, ogImage: 'https://smarttechllc.am/img/smart-tech.png' } : a), revision: 1 }],
    ['photos', { body: [{ id: 'p1', image: '/img/smart-tech.png', title: 'Brand' }], revision: 1 }]
  ]);
  const media = new Map();
  const audits = [];
  const fakeDb = {
    async query(sql) {
      if (sql.startsWith('SELECT name, body, revision FROM st_documents')) {
        return [[...docs.entries()].map(([name, v]) => ({ name, body: JSON.stringify(v.body), revision: v.revision }))];
      }
      if (sql.startsWith('SELECT id FROM st_media')) {
        return [[...media.keys()].map(id => ({ id }))];
      }
      throw new Error('Unexpected query: ' + sql);
    },
    async execute(sql, params) {
      if (sql.startsWith('INSERT IGNORE INTO st_media')) {
        if (!media.has(params[0])) media.set(params[0], params[1]);
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('UPDATE st_documents SET body')) {
        const cur = docs.get(params[1]);
        docs.set(params[1], { body: JSON.parse(params[0]), revision: cur.revision + 1 });
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('INSERT INTO st_audit')) {
        audits.push(params);
        return [{ affectedRows: 1 }];
      }
      throw new Error('Unexpected execute: ' + sql);
    }
  };
  const fakeConvert = async (buf) => Buffer.concat([Buffer.from('WEBP:'), buf.subarray(0, 32)]);

  // Dry run must not write media or documents.
  const dry = await migrator.migrateImages({
    dryRun: true, allLocal: false, includeSupabase: false,
    db: fakeDb, transaction: work => work(fakeDb), convert: fakeConvert
  });
  assert.equal(dry.failed.length, 0);
  assert.equal(media.size, 0);
  assert.equal(audits.length, 0);
  assert.ok(dry.insertedMedia >= 2);

  // Real run writes deduplicated media and rewrites docs (keeping https://smarttechllc.am on ogImage).
  const first = await migrator.migrateImages({
    dryRun: false, allLocal: false, includeSupabase: false,
    db: fakeDb, transaction: work => work(fakeDb), convert: fakeConvert
  });
  assert.equal(first.failed.length, 0);
  assert.equal(media.size, first.insertedMedia);
  assert.match(docs.get('company').body.logo, /^\/media\/[a-f0-9-]{36}\.webp$/);
  assert.match(docs.get('company').body.heroImage, /^\/media\/[a-f0-9-]{36}\.webp$/);
  assert.equal(docs.get('photos').body[0].image, docs.get('company').body.heroImage);
  assert.equal(docs.get('seoArticles').body[0].ogImage, 'https://smarttechllc.am' + docs.get('company').body.heroImage);
  assert.equal(audits.length, first.updatedDocuments.length);

  // Second run is a clean idempotent no-op.
  const second = await migrator.migrateImages({
    dryRun: false, allLocal: false, includeSupabase: false,
    db: fakeDb, transaction: work => work(fakeDb), convert: fakeConvert
  });
  assert.equal(second.insertedMedia, 0);
  assert.equal(second.updatedDocuments.length, 0);
  assert.equal(second.failed.length, 0);
});

test('owner-only /updates endpoints enforce RBAC, policy persistence, apply, restart and error handling',async t=>{
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const {createReleaseManager} = require('../lib/release-manager');
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(),'st-rel-mgr-'));
  t.after(()=>fs.rmSync(tempRoot,{recursive:true,force:true}));
  fs.writeFileSync(path.join(tempRoot,'package.json'),JSON.stringify({version:'1.1.4'}));

  const mgr = createReleaseManager({root:tempRoot});
  const initStatus = await mgr.getStatus({fetchRemote:false});
  assert.equal(initStatus.version,'1.1.4');
  assert.equal(initStatus.gitAvailable,false);
  assert.equal(initStatus.autoUpdate,true);
  assert.deepEqual(mgr.setPolicy(false,'owner@example.test').autoUpdate,false);
  assert.equal(mgr.getPolicy().autoUpdate,false);
  const restartRes = mgr.requestRestart();
  assert.ok(restartRes.restartedAt);
  assert.ok(fs.existsSync(path.join(tempRoot,'tmp','restart.txt')));

  const password = crypto.randomBytes(20).toString('hex');
  const ownerRow = {email:'owner@example.test',privilege:'owner',generation:1,password_hash:await store.passwordHash(password)};
  const editorRow = {email:'editor@example.test',privilege:'editor',generation:1,password_hash:await store.passwordHash(password)};
  const rows = [ownerRow, editorRow];
  const audits = [];
  const db = {
    async query(sql) {
      if (sql.includes('FROM st_audit')) return [audits.slice().reverse()];
      throw new Error('Unexpected query: ' + sql);
    },
    async execute(sql, [value]) {
      if (sql.startsWith('SELECT * FROM st_staff WHERE email=')) return [rows.filter(r=>r.email===value)];
      if (sql.startsWith('INSERT INTO st_audit')) { audits.push({actor:value,action_name:'audit',target:'x',created_at:new Date().toISOString()}); return []; }
      throw new Error('Unexpected execute: ' + sql);
    }
  };
  t.mock.method(store,'db',()=>db);
  t.mock.method(store,'transaction',work=>work(db));

  let allowApply = true;
  const mockMgr = {
    async getStatus({fetchRemote}) {
      return { version:'1.1.4', gitAvailable:true, canOperate:true, branch:'main', commit:'abc123def456', clean:true,
        autoUpdate:mgr.getPolicy().autoUpdate, remoteChecked:fetchRemote, upToDate:false,
        available: fetchRemote ? { tag:'v1.1.5', commit:'fed456cba321', safeToApply:allowApply, blockedReason: allowApply?null:'Migrations detected', changedFiles:2 } : null };
    },
    setPolicy: (v,a)=>mgr.setPolicy(v,a),
    requestRestart: ()=>mgr.requestRestart(),
    async applyUpdate() {
      if (!allowApply) throw Object.assign(Error('Database migrations detected'),{safe:true,status:409});
      return { updated:true, tag:'v1.1.5', from:'abc123def456', to:'fed456cba321', restartedAt:new Date().toISOString() };
    }
  };

  const app = require('express')();
  app.use('/sysadmin', staffApp(origin, secret, '/sysadmin', {releaseManager:mockMgr}));
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());

  async function clientFor(email) {
    let cookie='', csrf='';
    const call = async (p,m='GET',d)=>{
      const r = await fetch('http://127.0.0.1:'+server.address().port+'/sysadmin'+p,{
        method:m, headers:{origin,cookie,'content-type':'application/json','x-csrf-token':csrf},
        body: d === undefined ? undefined : JSON.stringify(d)
      });
      if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
      if (p === '/session' && r.ok) csrf = (await r.clone().json()).csrf;
      return r;
    };
    assert.equal((await call('/login','POST',{email,password})).status,204);
    await call('/session');
    return call;
  }

  const editor = await clientFor(editorRow.email);
  assert.equal((await editor('/updates')).status,403);
  assert.equal((await editor('/updates/policy','PUT',{autoUpdate:false})).status,403);
  assert.equal((await editor('/updates/apply','POST',{})).status,403);
  assert.equal((await editor('/updates/restart','POST',{})).status,403);

  const owner = await clientFor(ownerRow.email);
  const checkRes = await owner('/updates?check=1');
  assert.equal(checkRes.status,200);
  const checkJson = await checkRes.json();
  assert.equal(checkJson.available.tag,'v1.1.5');

  const polRes = await owner('/updates/policy','PUT',{autoUpdate:true});
  assert.equal(polRes.status,200);
  assert.equal((await polRes.json()).autoUpdate,true);

  const restartHttp = await owner('/updates/restart','POST',{});
  assert.equal(restartHttp.status,200);

  const applyHttp = await owner('/updates/apply','POST',{});
  assert.equal(applyHttp.status,200);
  assert.equal((await applyHttp.json()).tag,'v1.1.5');

  allowApply = false;
  const blockedApply = await owner('/updates/apply','POST',{});
  assert.equal(blockedApply.status,409);
});

test('staff cryptography uses HKDF-SHA256, AES-256-GCM AAD binding and tamper-evident update policy',async t=>{
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const staffCrypto = require('../lib/staff-crypto');
  const { createReleaseManager } = require('../lib/release-manager');
  const { keygen, encryptBuffer, verify } = require('./backup-crypto.cjs');

  assert.throws(()=>staffCrypto.assertStrongSecret('short'));
  assert.throws(()=>staffCrypto.assertStrongSecret('x'.repeat(64)));

  const cipherMain = staffCrypto.createSessionCipher(secret,'https://smarttechllc.am/sysadmin:staff-session-v2');
  const cipherSub = staffCrypto.createSessionCipher(secret,'https://sysadmin.smarttechllc.am:staff-session-v2');
  const sealed = cipherMain.seal(['owner@smarttechllc.am',1,Date.now()+60000,'nonce-1']);
  assert.ok(sealed.startsWith('v2.'));
  assert.equal(sealed.includes('owner'),false);
  assert.equal(cipherMain.open(sealed)[0],'owner@smarttechllc.am');
  assert.equal(cipherSub.open(sealed),null);
  const parts = sealed.split('.');
  parts[2] = parts[2].slice(0,-1) + (parts[2].endsWith('A') ? 'B' : 'A');
  assert.equal(cipherMain.open(parts.join('.')),null);

  const csrf = cipherMain.csrfToken(sealed);
  assert.equal(cipherMain.verifyCsrf(sealed,csrf),true);
  assert.equal(cipherMain.verifyCsrf(sealed,csrf.slice(0,-1)+'X'),false);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'st-crypto-policy-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const prevSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = secret;
  try {
    const mgr = createReleaseManager({root:dir});
    const saved = mgr.setPolicy(true,'owner@smarttechllc.am');
    assert.equal(saved.autoUpdate,true);
    assert.equal(mgr.getPolicy().integrityOk,true);
    const pFile = path.join(dir,'admin','data','update-policy.json');
    const raw = JSON.parse(fs.readFileSync(pFile,'utf8'));
    raw.autoUpdate = false;
    fs.writeFileSync(pFile,JSON.stringify(raw));
    const tampered = mgr.getPolicy();
    assert.equal(tampered.integrityOk,false);
    assert.equal(tampered.autoUpdate,false);
  } finally {
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
  }

  const keyFile = path.join(dir,'backup.key');
  const outEnc = path.join(dir,'db.json.enc');
  await keygen(keyFile);
  const payload = Buffer.from(JSON.stringify({ ok: true }));
  await encryptBuffer(payload, outEnc, keyFile);
  assert.deepEqual(await verify(outEnc, keyFile), {
    bytes: payload.length,
    sha256: crypto.createHash('sha256').update(payload).digest('hex')
  });
});

test('MySQL-native member auth, profiles, avatar upload, team enrichment and owner member CRUD work without Supabase',async t=>{
  const mysqlMembers = require('../lib/mysql-members');
  const seed = store.seed();
  const docs = new Map(Object.entries(seed).map(([k,v])=>[k,{body:v,revision:1}]));
  const members = new Map();
  const media = new Map();
  const ownerPassword = crypto.randomBytes(20).toString('hex');
  const ownerRow = {email:'owner@example.test',privilege:'owner',generation:1,password_hash:await store.passwordHash(ownerPassword)};
  const fakeDb = {
    async query(sql) {
      if (sql.startsWith('SELECT name,body,revision FROM st_documents')) {
        return [[...docs.entries()].map(([name,v])=>({name,body:JSON.stringify(v.body),revision:v.revision}))];
      }
      if (sql.includes('FROM st_members WHERE blocked=0')) {
        return [[...members.values()].filter(m=>!m.blocked)];
      }
      if (sql.startsWith('SELECT id,username,email,full_name')) {
        return [[...members.values()]];
      }
      if (sql.includes('FROM st_audit')) return [[]];
      if (sql.includes('information_schema.TABLES')) return [[{name:'st_media',rowCount:1,sizeMb:15.4}]];
      throw new Error('Unexpected query: ' + sql);
    },
    async execute(sql, params) {
      if (sql.startsWith('SELECT * FROM st_staff WHERE email=')) return [[ownerRow].filter(s=>s.email===params[0])];
      if (sql.startsWith('INSERT INTO st_members')) {
        const [id, username, email, password_hash, full_name, role, employee_id] = params;
        members.set(id, { id, username, email, password_hash, full_name, avatar_url:'', bio:'', phone:'', role, employee_id, website:'', social_links:'{}', resume:'{}', blocked:0, generation:1 });
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('SELECT * FROM st_members WHERE email=')) return [[...members.values()].filter(m=>m.email===params[0])];
      if (sql.startsWith('SELECT id,email,full_name,username,role,blocked,generation FROM st_members WHERE id=')) return [[...members.values()].filter(m=>m.id===params[0])];
      if (sql.startsWith('SELECT * FROM st_members WHERE id=')) return [[...members.values()].filter(m=>m.id===params[0])];
      if (sql.startsWith('SELECT * FROM st_members WHERE username=')) return [[...members.values()].filter(m=>m.username===params[0] && !m.blocked)];
      if (sql.startsWith('UPDATE st_members SET generation=generation+1')) {
        const m = members.get(params[0]); if (m) m.generation += 1; return [{ affectedRows: m ? 1 : 0 }];
      }
      if (sql.startsWith('UPDATE st_members SET full_name=')) {
        const m = members.get(params[10]);
        Object.assign(m, { full_name: params[0], username: params[1], avatar_url: params[2], bio: params[3], phone: params[4], website: params[5], social_links: params[6], resume: params[7], password_hash: params[8], generation: params[9] });
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('UPDATE st_members SET email=')) {
        const m = members.get(params[8]);
        Object.assign(m, { email: params[0], username: params[1], role: params[2], employee_id: params[3], full_name: params[4], blocked: params[5], password_hash: params[6] || m.password_hash, generation: m.generation + params[7] });
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('UPDATE st_members SET blocked=')) {
        const m = members.get(params[1]); if (m) m.blocked = params[0] ? 1 : 0; return [{ affectedRows: m ? 1 : 0 }];
      }
      if (sql.startsWith('DELETE FROM st_members WHERE id=')) return [{ affectedRows: members.delete(params[0]) ? 1 : 0 }];
      if (sql.startsWith('SELECT body FROM st_documents WHERE name=')) {
        const d = docs.get(params[0]); return [d ? [{ body: JSON.stringify(d.body) }] : []];
      }
      if (sql.startsWith('UPDATE st_documents SET body=')) {
        const cur = docs.get(params[1]); docs.set(params[1], { body: JSON.parse(params[0]), revision: cur.revision + 1 }); return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('INSERT INTO st_media')) { media.set(params[0], params[1]); return [{ affectedRows: 1 }]; }
      if (sql.startsWith('INSERT INTO st_audit')) return [{ affectedRows: 1 }];
      throw new Error('Unexpected execute: ' + sql);
    }
  };
  t.mock.method(store,'db',()=>fakeDb);
  t.mock.method(store,'transaction',work=>work(fakeDb));

  const prevSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = secret;
  t.after(() => { if (prevSecret === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = prevSecret; });

  const app = require('express')();
  app.use('/sysadmin', staffApp(origin, secret, '/sysadmin'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());

  let cookie='', csrf='';
  const call = async (p,m='GET',d)=>{
    const r = await fetch('http://127.0.0.1:'+server.address().port+'/sysadmin'+p,{
      method:m, headers:{origin,cookie,'content-type':'application/json','x-csrf-token':csrf},
      body: d === undefined ? undefined : JSON.stringify(d)
    });
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    if (p === '/session' && r.ok) csrf = (await r.clone().json()).csrf;
    return r;
  };
  assert.equal((await call('/login','POST',{email:ownerRow.email,password:ownerPassword})).status,204);
  await call('/session');

  // Create member linked to 'director' team member
  const created = await call('/members','POST',{
    username:'director.arm', email:'dir@smarttechllc.am', password:'member-pass-1234',
    fullName:'Արմեն Տնօրեն', role:'member', employeeId:'director'
  });
  assert.equal(created.status,201);
  const { id } = await created.json();

  // Member login & session
  const badLogin = await mysqlMembers.login('dir@smarttechllc.am','wrong-pass-1234');
  assert.equal(badLogin.status,401);
  const okLogin = await mysqlMembers.login('dir@smarttechllc.am','member-pass-1234');
  assert.equal(okLogin.status,200);
  const sess = await mysqlMembers.getSession(okLogin.token);
  assert.equal(sess.userId,id);

  // Avatar upload -> st_media
  const png = await require('sharp')({create:{width:8,height:8,channels:3,background:'teal'}}).png().toBuffer();
  const avatar = await mysqlMembers.saveAvatar({ name:'av.png', mime:'image/png', data:'data:image/png;base64,'+png.toString('base64') }, id);
  assert.match(avatar.url, /^\/media\/[a-f0-9-]{36}\.webp$/);

  // Profile update syncs st_members & st_documents.team & rotates generation when password changes
  const updated = await mysqlMembers.updatePrivateProfile(id, {
    full_name:'Արմեն Գ.', username:'director.arm', phone:'+37477112233',
    website:'https://smarttechllc.am', social_links:{ telegram:'https://t.me/smarttechllc' },
    picture: avatar.url, message:'Ինժեներական ղեկավարում', newPassword:'new-member-pass-99'
  });
  assert.equal(updated.full_name,'Արմեն Գ.');
  assert.equal(updated.position, seed.team[0].title);
  assert.equal(await mysqlMembers.getSession(okLogin.token), null);

  // Public profile & store.payload() team enrichment
  const pub = await mysqlMembers.getPublicProfile('director.arm');
  assert.equal(pub.avatar_url, avatar.url);
  const payload = await store.payload();
  const enrichedDirector = payload.collections.team.find(m=>m.id==='director');
  assert.equal(enrichedDirector.fullName,'Արմեն Գ.');
  assert.equal(enrichedDirector.image, avatar.url);

  // Check dbStats in /updates and member delete
  const updRes = await call('/updates');
  const updJson = await updRes.json();
  assert.equal(updJson.dbStats.totalMb, 15.4);
  assert.equal((await call('/members/'+id,'DELETE')).status,204);
  assert.equal(members.size, 0);
});

test('mail composition with a local stream transport',async()=>{
  const mail=require('nodemailer').createTransport({streamTransport:true,buffer:true});
  const result=await mail.sendMail({from:'test@example.test',to:'fixture@example.test',subject:'Smart Tech',text:'Fixture'});
  assert.match(result.message.toString(),/Subject: Smart Tech/);
});
