'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
test('server.js starts once when loaded by a simulated Passenger loader', async () => {
  assert.ok(!fs.existsSync(path.resolve(__dirname,'../.env')) && !fs.existsSync(path.resolve(__dirname,'../.env.local')));
  for (const key of Object.keys(process.env)) if (/SUPABASE|POSTGRES|OPENAI|GEMINI|SMTP|RESEND/.test(key)) delete process.env[key];
  let calls=0, configuration;
  process.env.STAFF_ORIGIN='https://smarttechllc.am';
  process.env.SESSION_SECRET=require('node:crypto').randomBytes(32).toString('hex');
  global.PhusionPassenger = { configure(value) { configuration=value; } };
  const original = http.Server.prototype.listen;
  http.Server.prototype.listen = function (target, ...args) {
    calls++; assert.equal(target,'passenger');
    return original.call(this,0,...args); // Emulates binding; no actual Passenger daemon.
  };
  let server;
  try {
    const app = require('../server'); server=app.httpServer;
    assert.ok(server); if(!server.listening) await new Promise(resolve=>server.once('listening',resolve));
    assert.deepEqual(configuration,{autoInstall:false});
    assert.equal(app.start(),server); assert.equal(require('../app'),server);
    assert.equal(require('../new-start'),server); assert.equal(calls,1);
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/status');
    assert.equal((await response.json()).runtime,'passenger');
    const get=(host,route,headers={})=>new Promise((resolve,reject)=>{
      http.get({hostname:'127.0.0.1',port:server.address().port,path:route,headers:{host,...headers}},res=>{
        let body='';
        res.on('data',chunk=>body+=chunk);
        res.on('end',()=>resolve({status:res.statusCode,location:res.headers.location,body}));
      }).on('error',reject);
    });
    const staff='sysadmin.smarttechllc.am', web='smarttechllc.am';
    for (const route of ['/sysadmin','/sysadmin/','/sysadmin/login']) {
      const page = await get(web,route);
      assert.equal(page.status,200);
      assert.match(page.body,/data-account="staff"/);
      assert.match(page.body,/src="\/sysadmin\/src\/sections\/profile\/sign-in.js/);
      assert.doesNotMatch(page.body,/id="workspace"/);
    }
    assert.equal((await get(web,'/sysadmin/src/sections/profile/sign-in.js')).status,200);
    assert.equal((await get(web,'/sysadmin/session')).status,401);
    assert.equal((await get(web,'/sysadmin/inbox')).status,401);
    const wwwSysadmin = await get('www.'+web,'/sysadmin');
    assert.equal(wwwSysadmin.status,301);
    assert.equal(wwwSysadmin.location,'https://smarttechllc.am/sysadmin');
    assert.equal((await get('other.test','/sysadmin',{'x-forwarded-host':web})).status,404);
    assert.equal((await get(staff,'/')).status,503);
    assert.match((await get(web,'/login',{'x-forwarded-host':staff})).body,/data-account="public"/);
    assert.equal((await get(web,'/api/admin')).status,404);
    assert.equal((await get(web,'/admin')).status,404);
    assert.equal(calls,1);
  } finally {
    http.Server.prototype.listen=original; delete global.PhusionPassenger;
    if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  }
});
