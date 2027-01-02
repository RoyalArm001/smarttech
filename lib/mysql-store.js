'use strict';
const fs = require('node:fs');
const path = require('node:path');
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
  const conn = await store.db().getConnection();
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
const COLLECTION_SCHEMA = {
  company: 'object',
  contacts: 'object',
  locales: 'object',
  navigation: 'array',
  partners: 'array',
  photos: 'array',
  projectSettings: 'object',
  projects: 'array',
  seo: 'object',
  seoArticles: 'array',
  seoLandings: 'array',
  services: 'array',
  team: 'array',
  technologyPartners: 'array'
};
const names = Object.keys(COLLECTION_SCHEMA);
function seed() {
  const publicSitePath = path.resolve(__dirname, '../content/public-site.json');
  let docs;
  if (fs.existsSync(publicSitePath)) {
    docs = structuredClone(require(publicSitePath).collections);
  } else {
    docs = {
      company: { name: 'Smart Tech', legalName: 'Smart Tech LLC', assetBase: '', logo: '', logoOptions: [], heroImages: [], licenseDocuments: [], stats: [], about: [], values: [] },
      contacts: { phone: '', secondaryPhone: '', email: '', address: '', hours: '', mapUrl: '', socials: [] },
      locales: { hy: {}, ru: {}, en: {} },
      navigation: [],
      partners: [],
      projectSettings: { featuredProjectId: '', activeProjectIds: [], completedGallery: [] },
      projects: [],
      services: [],
      team: [],
      technologyPartners: []
    };
  }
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
function check(ok, status = 400) {
  if (!ok) throw Object.assign(Error('Invalid request'), {status});
}
function validate(name, body) {
  check(names.includes(name) && body && typeof body === 'object');
  check(Array.isArray(body) === (COLLECTION_SCHEMA[name] === 'array'));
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
    const isSlugCollection = name === 'seoArticles' || name === 'seoLandings';
    const key = isSlugCollection ? 'slug' : (body[0]?.slug ? 'slug' : body[0]?.id ? 'id' : null);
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
  const [rows] = await store.db().query('SELECT name,body,revision FROM st_documents ORDER BY name');
  const collections = Object.fromEntries(rows.filter(r => names.includes(r.name)).map(r => [r.name,decode(r.body)]));
  check(names.every(k => Object.hasOwn(collections,k)),503);
  if (Array.isArray(collections.team)) {
    try {
      const [memberRows] = await store.db().query(
        'SELECT id,username,email,full_name,avatar_url,bio,phone,employee_id,website,social_links,resume FROM st_members WHERE blocked=0'
      );
      if (memberRows && memberRows.length) {
        const byEmployee = new Map();
        const byUsername = new Map();
        for (const m of memberRows) {
          if (m.employee_id) byEmployee.set(m.employee_id, m);
          if (m.username) byUsername.set(m.username, m);
        }
        const { normalizeResume } = require('./profile-resume');
        collections.team = collections.team.map(member => {
          const p = byEmployee.get(member.id) || (member.username ? byUsername.get(member.username) : null);
          if (!p) return member;
          const socialLinks = p.social_links ? decode(p.social_links) : {};
          const socials = Object.entries({ ...socialLinks, website: p.website })
            .filter(([, href]) => href)
            .map(([label, href]) => ({ label, href, type: label }));
          return {
            ...member,
            username: p.username || member.username || '',
            fullName: p.full_name || member.fullName || '',
            image: p.avatar_url || member.image || '',
            text: p.bio || member.text || '',
            phone: p.phone || member.phone || '',
            email: p.email || member.email || '',
            resume: p.resume ? normalizeResume(decode(p.resume)) : (member.resume || null),
            socials: socials.length ? socials : (member.socials || [])
          };
        });
      }
    } catch (err) {
      if (!['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(err?.code)) throw err;
    }
  }
  return {source:'mysql',version:1,updatedAt:rows.map(r => r.revision).join('-'),collections};
}
async function passwordHash(password, salt = crypto.randomBytes(16).toString('hex')) {
  check(typeof password === 'string' && password.length >= 14 && password.length <= 256 && new Set(password.trim()).size >= 4);
  check(typeof salt === 'string' && salt.length >= 16 && salt.length <= 128 && !salt.includes(':'));
  return salt + ':' + (await scrypt(password,salt,64,{N:32768,maxmem:67108864})).toString('hex');
}
async function memberPasswordHash(password, salt = crypto.randomBytes(16).toString('hex')) {
  check(typeof password === 'string' && password.length >= 8 && password.length <= 256 && new Set(password.trim()).size >= 4);
  check(typeof salt === 'string' && salt.length >= 16 && salt.length <= 128 && !salt.includes(':'));
  return salt + ':' + (await scrypt(password,salt,64,{N:32768,maxmem:67108864})).toString('hex');
}
async function audit(conn, actor, action, target, previous = null) {
  await conn.execute('INSERT INTO st_audit(actor,action_name,target,previous_body) VALUES(?,?,?,?)',
    [actor,action,target,previous === null ? null : JSON.stringify(previous)]);
}
async function inbox(entry) {
  await store.db().execute('INSERT INTO st_inbox(id,body) VALUES(?,?)',[entry.id,JSON.stringify(entry)]);
}
async function blocked(id) {
  const [[row]] = await store.db().execute('SELECT blocked FROM st_members WHERE id=?',[id]);
  return Boolean(row?.blocked);
}
const store = {blocked,db,transaction,seed,names,check,validate,decode,payload,passwordHash,memberPasswordHash,audit,inbox,close:()=>pool?.end()};
module.exports = store;
