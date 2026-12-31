'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {isDeepStrictEqual} = require('node:util');
const store = require('../lib/mysql-store');
const site = 'https://smarttechllc.am';
const staff = site+'/sysadmin';

// Read-only diagnostics. Never print response bodies, database records or credentials.
async function checkAdmin(get = fetch, read = store.payload) {
  const checks = [];
  const request = url => get(url,{redirect:'manual', signal:AbortSignal.timeout(8000)});
  async function test(label, check) {
    try {
      checks.push({label, ok:Boolean(await check())});
    } catch (error) {
      const code = error.cause?.code || error.code;
      const hint = ['ENOTFOUND','ECONNREFUSED','ER_ACCESS_DENIED_ERROR','ER_BAD_DB_ERROR','ER_NO_SUCH_TABLE'].includes(code) ? code : '';
      checks.push({label, ok:false, hint});
    }
  }
  await test('Staff HTTPS login',async()=>{
    const r = await request(staff+'/login');
    return r.status === 200 && (await r.text()).includes('data-account="staff"');
  });
  await test('Anonymous /sysadmin serves only the staff login',async()=>{
    const r = await request(staff);
    const html = await r.text();
    return r.status === 200 && html.includes('data-account="staff"') && !html.includes('id="workspace"');
  });
  await test('Public home has no login link',async()=>{
    const r = await request(site+'/');
    return r.ok && !/profile-page-link|href=["'](?:\/login|\/admin|\/sysadmin|https:\/\/sysadmin\.)/i.test(await r.text());
  });
  let docs, live;
  await test('Staff MySQL content readable',async()=>{ docs=await read(); return docs?.source==='mysql'; });
  await test('Public site uses MySQL',async()=>{
    const response=await request(site+'/api/content?refresh=1');
    if (!response.ok) return false;
    live=await response.json();
    return live?.source==='mysql';
  });
  if (docs && live?.source==='mysql') {
    await test('Public and staff content match',()=>docs.updatedAt===live.updatedAt && isDeepStrictEqual(docs.collections,live.collections));
  }
  return checks;
}
module.exports = checkAdmin;
if (require.main === module) {
  const file=path.resolve(__dirname,'../.env');
  if (fs.existsSync(file)) process.loadEnvFile(file);
  checkAdmin().then(checks=>{
    for (const {label,ok,hint} of checks) console.log(ok?'OK':'FAIL',label,hint||'');
    if (checks.some(check=>!check.ok)) process.exitCode=1;
  }).finally(store.close);
}
