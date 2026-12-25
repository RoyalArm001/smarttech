'use strict';
const fs = require('node:fs');
const path = require('node:path');
const envFile = path.resolve(__dirname,'../.env');
if (require.main === module && fs.existsSync(envFile)) process.loadEnvFile(envFile);
const crypto = require('node:crypto');
const s = require('../lib/mysql-store');
async function migrate() {
  const dir = path.resolve(__dirname,'../sql/mysql');
  const conn = await s.db().getConnection();
  try {
    const [[lock]] = await conn.query("SELECT GET_LOCK(CONCAT('st:',LEFT(SHA2(DATABASE(),256),50)),10) AS acquired");
    s.check(lock.acquired === 1);
    await conn.query('CREATE TABLE IF NOT EXISTS st_migrations(version VARCHAR(128) PRIMARY KEY, checksum CHAR(64) NOT NULL)');
    for (const file of fs.readdirSync(dir).filter(f=>/^\d+_.*\.sql$/.test(f)).sort()) {
      const sql = fs.readFileSync(path.join(dir,file),'utf8').replace(/\r\n/g,'\n');
      const hash = crypto.createHash('sha256').update(sql).digest('hex');
      const [[old]] = await conn.execute('SELECT checksum FROM st_migrations WHERE version=?',[file]);
      if (old && old.checksum !== hash) throw Error('Changed migration '+file);
      if (old) continue;
      for (const statement of sql.split(/;\s*(?:\n|$)/)) if (statement.trim()) await conn.query(statement);
      await conn.execute('INSERT INTO st_migrations VALUES(?,?)',[file,hash]);
    }
  } finally { conn.destroy(); }
}
async function run(command, file) {
  if (command === 'check') {
    const missing = ['DB_NAME','DB_USER','DB_PASSWORD'].filter(key=>!process.env[key]);
    if (missing.length) throw Error('Missing settings: '+missing.join(', '));
    const [[row]] = await s.db().query('SELECT 1 AS connected');
    s.check(row.connected === 1);
    console.log('MySQL connected. Public MySQL mode: '+(process.env.PUBLIC_CONTENT_SOURCE==='mysql'?'on':'off'));
    return;
  }
  if (command === 'export-public') {
    const data = await require('../server').exportPublicData();
    s.check(data?.collections?.projects?.length && data.collections.team?.length);
    s.check(path.isAbsolute(file) && path.relative(path.resolve(__dirname,'..'),file).startsWith('..'+path.sep));
    fs.writeFileSync(file,JSON.stringify(data,null,2),{flag:'wx',mode:0o600});
    return;
  }
  if (command === 'migrate') return migrate();
  if (command === 'verify') return console.log(Object.keys((await s.payload()).collections));
  if (command === 'owner') {
    const email = process.env.ST_OWNER_EMAIL?.toLowerCase();
    s.check(email && /^[^\s@]+@[^\s@]+$/.test(email));
    const hash = await s.passwordHash(process.env.ST_OWNER_PASSWORD);
    return s.transaction(async c => {
      await c.execute("INSERT INTO st_staff(email,password_hash,privilege) VALUES(?,?,'owner')",[email,hash]);
      await s.audit(c,email,'bootstrap',email);
    });
  }
  if (command !== 'import') throw Error('Use migrate, import [reviewed.json], verify or owner');
  const data = file ? JSON.parse(fs.readFileSync(file,'utf8')) : {};
  const docs = s.seed();
  if (file) s.check(data.collections && Object.keys(data.collections).length);
  for (const [name,value] of Object.entries(data.collections || {})) {
    s.validate(name,value);
    docs[name] = value;
  }
  await s.transaction(async c => {
    for (const [name,value] of Object.entries(docs)) {
      s.validate(name,value);
      await c.execute('INSERT INTO st_documents(name,body) VALUES(?,?)',[name,JSON.stringify(value)]);
    }
    for (const profile of data.profiles || []) {
      s.check(/^[a-f0-9-]{36}$/i.test(profile.id));
      await c.execute('INSERT INTO st_members(id,username,blocked) VALUES(?,?,?)',
        [profile.id,profile.username || null,profile.is_active === false]);
    }
    for (const row of data.contact_messages || []) {
      s.check(row.id);
      await c.execute('INSERT INTO st_inbox(id,body,created_at) VALUES(?,?,?)',
        [String(row.id),JSON.stringify(row),new Date(row.created_at)]);
    }
    await s.audit(c,'cli','import','initial');
  });
}
module.exports = run;
if (require.main === module) run(...process.argv.slice(2)).then(()=>console.log('OK')).catch(e=>{
  console.error(e.code || e.message); process.exitCode=1;
}).finally(s.close);
