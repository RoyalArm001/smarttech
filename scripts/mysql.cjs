'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {loadEnvFile} = require('../lib/load-env');
const envFile = path.resolve(__dirname,'../.env');
if (require.main === module) loadEnvFile(envFile);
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
    const missing = ['DB_NAME','DB_USER','DB_PASSWORD'].filter(key=>!process.env[key]?.trim());
    if (missing.length) throw Error('Missing settings: '+missing.join(', '));
    const [[row]] = await s.db().query('SELECT 1 AS connected');
    s.check(row.connected === 1);
    console.log('MySQL connected. Public MySQL mode: '+(process.env.PUBLIC_CONTENT_SOURCE==='mysql'?'on':'off'));
    const staffOrigin = String(process.env.STAFF_ORIGIN || '').trim().replace(/\/+$/, '');
    const originValid = staffOrigin === 'https://smarttechllc.am' || staffOrigin === 'https://sysadmin.smarttechllc.am';
    const sec = process.env.SESSION_SECRET || '';
    const secretValid = sec.length >= 32 && new Set(sec).size >= 8;
    console.log('Staff origin: '+(originValid ? staffOrigin : 'INVALID (set STAFF_ORIGIN=https://smarttechllc.am)'));
    console.log('Session secret: '+(secretValid ? 'OK (HKDF-SHA256 + AES-256-GCM)' : 'MISSING/WEAK (run npm run env:prepare)'));
    const [tableRows] = await s.db().query('SHOW TABLES');
    const existing = new Set(tableRows.map(r => Object.values(r)[0]));
    const requiredTables = ['st_staff','st_audit','st_documents','st_inbox','st_members','st_media'];
    const missingTables = requiredTables.filter(t => !existing.has(t));
    if (missingTables.length) {
      console.log('Missing tables: '+missingTables.join(', ')+' (run npm run db -- migrate)');
      return;
    }
    console.log('Staff tables: OK');
    const [[counts]] = await s.db().query("SELECT COUNT(*) AS total, SUM(privilege != 'disabled') AS active, SUM(privilege = 'owner') AS owners FROM st_staff");
    const active = Number(counts?.active || 0);
    const owners = Number(counts?.owners || 0);
    console.log('Staff accounts: '+active+' active ('+owners+' owner)'+(active === 0 ? ' — run npm run db -- owner' : ''));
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
    const email = process.env.ST_OWNER_EMAIL?.trim().toLowerCase();
    s.check(email && /^[^\s@]+@[^\s@]+$/.test(email));
    const hash = await s.passwordHash(process.env.ST_OWNER_PASSWORD);
    return s.transaction(async c => {
      await c.execute("INSERT INTO st_staff(email,password_hash,privilege) VALUES(?,?,'owner')",[email,hash]);
      await s.audit(c,email,'bootstrap',email);
    });
  }
  if (command === 'reset-owner') {
    const email = process.env.ST_OWNER_EMAIL?.trim().toLowerCase();
    s.check(email && /^[^\s@]+@[^\s@]+$/.test(email));
    const hash = await s.passwordHash(process.env.ST_OWNER_PASSWORD);
    return s.transaction(async c => {
      const [result] = await c.execute("UPDATE st_staff SET password_hash=?, generation=generation+1 WHERE email=? AND privilege='owner'",[hash,email]);
      s.check(result.affectedRows === 1, 404);
      await s.audit(c,email,'reset-owner',email);
    });
  }
  if (command === 'stats') {
    const { readStats } = require('./migrate-all-to-mysql.cjs');
    console.log(JSON.stringify(await readStats(s.db()), null, 2));
    return;
  }
  if (command === 'migrate-all') {
    const { migrateAll } = require('./migrate-all-to-mysql.cjs');
    const flags = new Set(process.argv.slice(3));
    const result = await migrateAll({
      dryRun: flags.has('--dry-run'),
      includeSupabase: !flags.has('--no-supabase')
    });
    console.log(JSON.stringify(result, null, 2));
    if (result.images?.failed?.length) throw Error('Migration finished with image failure(s)');
    return;
  }
  if (command === 'migrate-images') {
    const { migrateImages } = require('./migrate-images-to-mysql.cjs');
    const flags = new Set(process.argv.slice(3));
    const summary = await migrateImages({
      dryRun: flags.has('--dry-run'),
      allLocal: !flags.has('--referenced-only'),
      includeSupabase: !flags.has('--no-supabase')
    });
    console.log(JSON.stringify(summary, null, 2));
    if (summary.failed.length) throw Error('Image migration finished with ' + summary.failed.length + ' failure(s)');
    return;
  }
  if (command === 'backup') {
    s.check(file && path.isAbsolute(file) && file.endsWith('.enc'));
    const { encryptBuffer } = require('./backup-crypto.cjs');
    const [documents] = await s.db().query('SELECT name, body, revision FROM st_documents ORDER BY name');
    const [staff] = await s.db().query('SELECT email, privilege, generation FROM st_staff ORDER BY email');
    const [members] = await s.db().query('SELECT id, username, email, full_name, avatar_url, bio, phone, role, employee_id, website, social_links, resume, blocked FROM st_members ORDER BY id');
    const [inbox] = await s.db().query('SELECT id, body, handled, created_at FROM st_inbox ORDER BY created_at, id');
    const snapshot = Buffer.from(JSON.stringify({
      version: 1,
      createdAt: new Date().toISOString(),
      documents: documents.map(r => ({ ...r, body: s.decode(r.body) })),
      staff,
      members,
      inbox: inbox.map(r => ({ ...r, body: s.decode(r.body) }))
    }, null, 2));
    await encryptBuffer(snapshot, file, process.env.BACKUP_KEY_FILE);
    return;
  }
  if (command !== 'import') throw Error('Use check, stats, migrate, migrate-all, import [reviewed.json], migrate-images, backup </abs/path.enc>, verify, owner or reset-owner');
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
