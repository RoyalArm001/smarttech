'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function prepare(input) {
  const defaults = new Map(Object.entries({
    NODE_ENV: 'production', PUBLIC_CONTENT_SOURCE: 'repository',
    DB_HOST: 'localhost', DB_PORT: '3306', DB_NAME: 'mdvovqwqjkwglcdq_SmartTech',
    DB_USER: '', DB_PASSWORD: '', SESSION_SECRET: '', STAFF_ORIGIN: 'https://sysadmin.smarttechllc.am'
  }));
  const lines = [];
  const seen = new Map();
  for (const line of input.split(/\r?\n/)) {
    const match = line.match(/^\s*([\w]+)\s*=(.*)$/);
    if (!match) {
      if (line.trim() && !line.trim().startsWith('#')) throw Error('Unsupported multiline .env entry');
      if (!/^\s*#.*(?:postgres|supabase_jwt_secret|firebase_database_url)/i.test(line)) lines.push(line);
      continue;
    }
    const [, key, raw] = match;
    if (/^(POSTGRES_\w+|SUPABASE_JWT_SECRET)$/.test(key)) continue;
    if (/^SMARTTECH_FIREBASE_/.test(key) && !raw.trim()) continue;
    if (seen.has(key)) {
      if (seen.get(key) !== raw) throw Error('Conflicting values for '+key);
      continue;
    }
    seen.set(key, raw);
    if (key === 'STAFF_ORIGIN' && !raw.trim()) continue;
    if (defaults.has(key)) defaults.set(key, raw);
    else lines.push(line);
  }
  if (!defaults.get('SESSION_SECRET').trim()) defaults.set('SESSION_SECRET',crypto.randomBytes(48).toString('hex'));
  const header = [...defaults].map(([key,value])=>key+'='+value);
  return header.join('\n')+'\n\n'+lines.join('\n').trim().replace(/\n{3,}/g,'\n\n')+'\n';
}

if (require.main === module) {
  const file = path.resolve(__dirname,'../.env');
  const stat = fs.lstatSync(file,{throwIfNoEntry:false});
  if (stat && !stat.isFile()) throw Error('Expected a regular .env file');
  const input = stat ? fs.readFileSync(file,'utf8') : '';
  const output = prepare(input);
  if (!stat) {
    fs.writeFileSync(file,output,{flag:'wx',mode:0o600});
  } else if (input !== output) {
    const temp = file+'.'+crypto.randomUUID();
    fs.writeFileSync(temp,output,{flag:'wx',mode:0o600});
    fs.renameSync(temp,file);
  }
  console.log('Prepared .env. Check DB_USER, DB_PASSWORD and PUBLIC_CONTENT_SOURCE.');
}
module.exports = prepare;
