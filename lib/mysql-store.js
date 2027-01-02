'use strict';
const mysql = require('mysql2/promise');
const crypto = require('node:crypto');
const scrypt = require('node:util').promisify(crypto.scrypt);
let pool;
function db() {
  const env = process.env;
  const database = env.DB_NAME?.trim();
  const user = env.DB_USER?.trim();
  const password = env.DB_PASSWORD;
  if (!database || !user || !password) {
    throw Object.assign(Error('Missing MySQL configuration'), {code:'DB_CONFIG_MISSING'});
  }
  const socketPath = env.DB_SOCKET?.trim();
  const target = socketPath
    ? { socketPath }
    : { host: env.DB_HOST?.trim() || 'localhost', port: Number(env.DB_PORT) || 3306 };
  return pool ||= mysql.createPool({
    ...target,
    database, user, password,
    charset: 'utf8mb4', connectionLimit: 4, queueLimit: 40, connectTimeout: 5000
  });
}
async function transaction(work) {
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally { conn.release(); }
}
function seed() {
  const docs = structuredClone(require('../content/public-site.json').collections);
  docs.seoArticles = require('./seo-articles').articles;
  docs.seoLandings = require('./seo-landings').landingPages;
  const seo = require('./seo-config');
  docs.seo = Object.fromEntries(['hy','ru','en'].map(lang => [lang,
    Object.fromEntries(Object.keys(seo.routeSeo).map(key => {
      const {title, description} = seo.getRouteSeo(key, lang);
      return [key, {title, description}];
    }))]));
  docs.photos = [];
  return docs;
}
const names = Object.keys(seed());
function check(ok, status = 400) {
  if (!ok) throw Object.assign(Error('Invalid request'), {status});
}
function validate(name, body) {
  check(names.includes(name) && body && typeof body === 'object');
  const original = seed()[name];
  check(Array.isArray(body) === Array.isArray(original));
  function visit(value, depth) {
    check(depth < 32);
    if (typeof value === 'string') {
      check(!/^(javascript|vbscript|data|file):/i.test(value.replace(/[\s\x00-\x1f]/g,'')));
      check(!/<\/?[a-z!]/i.test(value));
    }
    if (value && typeof value === 'object') for (const [k,v] of Object.entries(value)) {
      check(!['__proto__','constructor','prototype'].includes(k));
      visit(v, depth+1);
    }
  }
  visit(body,0);
  if (Array.isArray(body)) {
    const key = original[0]?.slug ? 'slug' : original[0]?.id ? 'id' : null;
    const seen = new Set();
    for (const row of body) {
      check(row && typeof row === 'object' && !Array.isArray(row));
      if (key) {
        check(row[key] && !seen.has(String(row[key])));
        seen.add(String(row[key]));
      }
      if (name === 'photos') check(typeof row.image === 'string' && /^(https:\/\/|\/(?!\/)|img\/|src\/)/.test(row.image));
    }
    if (key === 'slug') {
      check(original.every(x => seen.has(x.slug)));
      if (name === 'seoLandings') check(original.length === seen.size);
      for (const item of body) {
        check(typeof item.slug === 'string' && /^[a-z0-9-]{1,120}$/.test(item.slug));
        if (name === 'seoArticles') {
          check(typeof item.titleHy === 'string' && typeof item.descriptionHy === 'string');
          check(Array.isArray(item.sections) && Array.isArray(item.faq));
          for (const lang of ['en','ru']) {
            const translation = item.translations?.[lang];
            check(typeof translation?.title === 'string' && typeof translation.description === 'string');
          }
        }
      }
    }
  }
  if (name === 'seo' || name === 'locales') for (const lang of ['hy','ru','en']) {
    check(body[lang] && typeof body[lang] === 'object');
    if (name === 'seo') for (const meta of Object.values(body[lang])) {
      check(meta && typeof meta.title === 'string' && typeof meta.description === 'string');
    }
  }
}
const decode = body => typeof body === 'string' ? JSON.parse(body) : body;
async function payload() {
  const [rows] = await db().query('SELECT name,body,revision FROM st_documents ORDER BY name');
  const collections = Object.fromEntries(rows.filter(r => names.includes(r.name)).map(r => [r.name,decode(r.body)]));
  check(names.every(k => Object.hasOwn(collections,k)),503);
  return {source:'mysql',version:1,updatedAt:rows.map(r => r.revision).join('-'),collections};
}
async function passwordHash(password, salt = crypto.randomBytes(16).toString('hex')) {
  check(typeof password === 'string' && password.length >= 14 && password.length <= 256 && new Set(password.trim()).size >= 4);
  check(typeof salt === 'string' && salt.length >= 16 && salt.length <= 128 && !salt.includes(':'));
  return salt + ':' + (await scrypt(password,salt,64,{N:32768,maxmem:67108864})).toString('hex');
}
async function audit(conn, actor, action, target, previous = null) {
  await conn.execute('INSERT INTO st_audit(actor,action_name,target,previous_body) VALUES(?,?,?,?)',
    [actor,action,target,previous === null ? null : JSON.stringify(previous)]);
}
async function inbox(entry) {
  await db().execute('INSERT INTO st_inbox(id,body) VALUES(?,?)',[entry.id,JSON.stringify(entry)]);
}
async function blocked(id) {
  const [[row]] = await db().execute('SELECT blocked FROM st_members WHERE id=?',[id]);
  return Boolean(row?.blocked);
}
module.exports = {blocked,db,transaction,seed,names,check,validate,decode,payload,passwordHash,audit,inbox,close:()=>pool?.end()};
