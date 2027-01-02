'use strict';
const path = require('node:path');
const rootDir = path.resolve(__dirname, '..');
const { loadEnvFile } = require('../lib/load-env');
if (require.main === module) loadEnvFile(path.join(rootDir, '.env'));

const store = require('../lib/mysql-store');
const { migrateImages, convertToWebp, mediaUuid } = require('./migrate-images-to-mysql.cjs');

async function ensureDocumentsSeeded(db) {
  const [rows] = await db.query('SELECT name FROM st_documents');
  const existing = new Set(rows.map(r => r.name));
  const seed = store.seed();
  const missing = Object.entries(seed).filter(([name]) => !existing.has(name));
  if (!missing.length) return 0;
  await store.transaction(async conn => {
    for (const [name, value] of missing) {
      store.validate(name, value);
      await conn.execute('INSERT IGNORE INTO st_documents(name, body) VALUES(?, ?)', [name, JSON.stringify(value)]);
    }
    await store.audit(conn, 'cli', 'seed-missing', String(missing.length));
  });
  return missing.length;
}

async function listAllSupabaseRows(client, table, orderCol = 'id') {
  const collected = [];
  let offset = 0;
  while (true) {
    const { data, error } = await client.from(table).select('*').order(orderCol, { ascending: true }).range(offset, offset + 999);
    if (error) throw error;
    if (!Array.isArray(data) || !data.length) break;
    collected.push(...data);
    if (data.length < 1000) break;
    offset += data.length;
  }
  return collected;
}

async function listAllAuthUsers(client) {
  const users = [];
  let page = 1;
  while (true) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const batch = data?.users || [];
    users.push(...batch);
    if (batch.length < 1000) break;
    page += 1;
  }
  return users;
}

async function syncSupabaseIntoMySql(options = {}) {
  const sbUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbSecret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sbUrl || !sbSecret || options.includeSupabase === false) {
    return { synced: false, reason: 'Supabase credentials not active; keeping repository/MySQL data.' };
  }

  const { createClient } = require('@supabase/supabase-js');
  const sb = createClient(sbUrl, sbSecret, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1. Pull profiles + auth metadata into st_members
  const [authUsers, profiles, contactMessages, contentCollections, teamRows, projectRows] = await Promise.all([
    listAllAuthUsers(sb),
    listAllSupabaseRows(sb, 'profiles', 'id'),
    listAllSupabaseRows(sb, 'contact_messages', 'created_at'),
    listAllSupabaseRows(sb, 'content_collections', 'id'),
    sb.from('team_members').select('*').order('display_order', { ascending: true }).then(r => { if (r.error) throw r.error; return r.data || []; }),
    sb.from('projects').select('*').order('display_order', { ascending: true }).then(r => { if (r.error) throw r.error; return r.data || []; })
  ]);

  const authById = new Map(authUsers.map(u => [u.id, u]));
  let membersUpserted = 0;
  let inboxInserted = 0;
  let docsSynced = 0;

  await store.transaction(async conn => {
    for (const p of profiles) {
      if (!p?.id || !/^[a-f0-9-]{36}$/i.test(p.id)) continue;
      const auth = authById.get(p.id);
      const employeeId = auth?.app_metadata?.employee_id ? String(auth.app_metadata.employee_id).slice(0, 90) : null;
      await conn.execute(
        `INSERT INTO st_members(id, username, email, full_name, avatar_url, bio, phone, role, employee_id, website, social_links, resume, blocked)
         VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           username=COALESCE(VALUES(username), username),
           email=COALESCE(VALUES(email), email),
           full_name=COALESCE(VALUES(full_name), full_name),
           avatar_url=COALESCE(NULLIF(avatar_url,''), VALUES(avatar_url)),
           bio=COALESCE(VALUES(bio), bio),
           phone=COALESCE(VALUES(phone), phone),
           role=VALUES(role),
           employee_id=COALESCE(employee_id, VALUES(employee_id)),
           website=COALESCE(VALUES(website), website),
           social_links=COALESCE(VALUES(social_links), social_links),
           resume=COALESCE(VALUES(resume), resume),
           blocked=VALUES(blocked)`,
        [
          p.id,
          p.username || null,
          (p.email || auth?.email || '').toLowerCase() || null,
          p.full_name || null,
          p.avatar_url || null,
          p.bio || null,
          p.phone || null,
          p.role || 'member',
          employeeId,
          p.website || null,
          JSON.stringify(p.social_links || {}),
          JSON.stringify(p.resume || {}),
          p.is_active === false ? 1 : 0
        ]
      );
      membersUpserted += 1;
    }

    for (const msg of contactMessages) {
      if (!msg?.id) continue;
      const [res] = await conn.execute(
        'INSERT IGNORE INTO st_inbox(id, body, handled, created_at) VALUES(?, ?, ?, ?)',
        [String(msg.id), JSON.stringify(msg), msg.status === 'resolved' ? 1 : 0, msg.created_at ? new Date(msg.created_at) : new Date()]
      );
      inboxInserted += res.affectedRows || 0;
    }

    // Only overwrite st_documents collections from Supabase if they aren't already migrated to /media/
    const [existingDocs] = await conn.query('SELECT name, body FROM st_documents');
    const docMap = new Map(existingDocs.map(d => [d.name, JSON.stringify(store.decode(d.body))]));
    const updates = [];
    for (const row of contentCollections) {
      if (store.names.includes(row.id) && row.payload && !docMap.get(row.id)?.includes('/media/')) {
        updates.push([row.id, row.payload]);
      }
    }
    if (teamRows.length && !docMap.get('team')?.includes('/media/')) {
      updates.push(['team', teamRows.map(row => ({
        ...(row.source_data || {}),
        id: row.id,
        order: row.display_order,
        department: row.department,
        roleLevel: row.role_level,
        managerId: row.manager_id,
        title: row.title,
        text: row.text,
        accent: row.accent,
        color: row.color,
        email: row.email,
        image: row.image_path || row.source_data?.image || '',
        coverImage: row.cover_image_path || row.source_data?.coverImage || '',
        focus: row.focus || [],
        socials: row.socials || [],
        certificates: row.certificates || []
      }))]);
    }
    if (projectRows.length && !docMap.get('projects')?.includes('/media/')) {
      updates.push(['projects', projectRows.map(row => ({
        ...(row.source_data || {}),
        id: row.id,
        title: row.title,
        status: row.status || 'current',
        progress: Number(row.progress || 0),
        phase: row.phase || row.source_data?.phase || '',
        order: row.display_order || 0,
        featured: Boolean(row.featured),
        works: row.works || [],
        images: row.images || [],
        systemImages: row.system_images || [],
        sector: row.sector || null,
        translations: row.translations || row.source_data?.translations || null
      }))]);
    }
    for (const [name, body] of updates) {
      store.validate(name, body);
      await conn.execute('UPDATE st_documents SET body=?, revision=revision+1 WHERE name=?', [JSON.stringify(body), name]);
      docsSynced += 1;
    }

    await store.audit(conn, 'cli', 'migrate-supabase', `members:${membersUpserted},inbox:${inboxInserted},docs:${docsSynced}`);
  });

  return { synced: true, membersUpserted, inboxInserted, docsSynced };
}

async function migrateMemberAvatars(db) {
  const [members] = await db.query('SELECT id, avatar_url FROM st_members WHERE avatar_url IS NOT NULL AND avatar_url != ""');
  let migrated = 0;
  for (const m of members) {
    if (/^\/media\/[a-f0-9-]{36}\.webp$/i.test(m.avatar_url)) continue;
    if (!/^https?:\/\//i.test(m.avatar_url)) continue;
    try {
      const res = await fetch(m.avatar_url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const bytes = Buffer.from(await res.arrayBuffer());
      const webp = await convertToWebp(bytes, m.avatar_url);
      const id = mediaUuid(webp);
      await db.execute('INSERT IGNORE INTO st_media(id, image) VALUES(?, ?)', [id, webp]);
      await db.execute('UPDATE st_members SET avatar_url=? WHERE id=?', ['/media/' + id + '.webp', m.id]);
      migrated += 1;
    } catch {}
  }
  return migrated;
}

async function readStats(db) {
  const [[dbRow]] = await db.query('SELECT DATABASE() AS dbName');
  const [tables] = await db.query(
    "SELECT table_name AS name, table_rows AS rowCount, ROUND((data_length + index_length) / 1024 / 1024, 2) AS sizeMb FROM information_schema.TABLES WHERE table_schema = DATABASE() AND table_name LIKE 'st\\_%' ORDER BY table_name"
  );
  const exactCounts = {};
  for (const t of ['st_documents', 'st_media', 'st_staff', 'st_members', 'st_inbox', 'st_audit']) {
    const [[c]] = await db.query('SELECT COUNT(*) AS n FROM ' + t);
    exactCounts[t] = Number(c?.n || 0);
  }
  const totalMb = Number(tables.reduce((sum, r) => sum + Number(r.sizeMb || 0), 0).toFixed(2));
  return { database: dbRow?.dbName || '', totalMb, tables, exactCounts };
}

async function migrateAll(options = {}) {
  const mysqlCmd = require('./mysql.cjs');
  await mysqlCmd('migrate');
  const db = store.db();
  const seededDocs = await ensureDocumentsSeeded(db);
  const supabaseSync = await syncSupabaseIntoMySql(options);
  const images = await migrateImages({
    dryRun: Boolean(options.dryRun),
    allLocal: true,
    includeSupabase: options.includeSupabase !== false
  });
  const memberAvatars = await migrateMemberAvatars(db);
  const stats = await readStats(db);
  return { seededDocs, supabaseSync, images, memberAvatars, stats };
}

module.exports = { migrateAll, readStats };

if (require.main === module) {
  const flags = new Set(process.argv.slice(2));
  migrateAll({
    dryRun: flags.has('--dry-run'),
    includeSupabase: !flags.has('--no-supabase')
  })
    .then(result => {
      console.log(JSON.stringify(result, null, 2));
      if (result.images?.failed?.length) process.exitCode = 1;
    })
    .catch(err => {
      console.error(err.code || err.message);
      process.exitCode = 1;
    })
    .finally(store.close);
}
