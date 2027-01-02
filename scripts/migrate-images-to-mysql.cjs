'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const rootDir = path.resolve(__dirname, '..');
const { loadEnvFile } = require('../lib/load-env');
if (require.main === module) loadEnvFile(path.join(rootDir, '.env'));
const store = require('../lib/mysql-store');

const SITE_ORIGIN = 'https://smarttechllc.am';
const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp|svg|avif|gif)$/i;
const MEDIA_URL_RE = /^(?:https:\/\/smarttechllc\.am)?\/media\/[a-f0-9-]{36}\.webp$/i;
const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
const MAX_WEBP_BYTES = 3500000;

let sharpCache;
function getSharp() {
  if (sharpCache === undefined) sharpCache = require('sharp');
  return sharpCache;
}

function mediaUuid(buffer) {
  const hex = crypto.createHash('sha256').update(buffer).digest('hex');
  const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    '5' + hex.slice(13, 16),
    variant + hex.slice(18, 20),
    hex.slice(20, 32)
  ].join('-');
}

function isImageReference(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || MEDIA_URL_RE.test(trimmed)) return false;
  if (/^(?:\/)?(?:img|src\/assets)\//.test(trimmed)) {
    return IMAGE_EXT_RE.test(trimmed.split(/[?#]/)[0]);
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.pathname.includes('/storage/v1/object/')) return true;
      if (/^(?:www\.)?smarttechllc\.am$/i.test(url.hostname) && /^\/(?:img|src\/assets)\//.test(url.pathname)) {
        return IMAGE_EXT_RE.test(url.pathname);
      }
      if (url.hostname === 'images.unsplash.com') return true;
      return IMAGE_EXT_RE.test(url.pathname);
    } catch {
      return false;
    }
  }
  return false;
}

function safeLocalFile(relOrUrl) {
  let pathname = String(relOrUrl || '').trim();
  if (/^https?:\/\//i.test(pathname)) {
    const url = new URL(pathname);
    if (!/^(?:www\.)?smarttechllc\.am$/i.test(url.hostname)) return null;
    pathname = decodeURIComponent(url.pathname);
  } else {
    pathname = decodeURIComponent(pathname.split(/[?#]/)[0]);
  }
  const clean = pathname.replace(/^\/+/, '').replace(/\\/g, '/');
  if (!/^(?:img|src\/assets)\//.test(clean)) return null;
  if (clean.split('/').some(part => !part || part === '.' || part === '..' || /[\x00-\x1f]/.test(part))) return null;
  const target = path.resolve(rootDir, clean);
  if (!target.startsWith(rootDir + path.sep)) return null;
  return fs.existsSync(target) && fs.statSync(target).isFile() ? target : null;
}

function loadPublicAssetIndex() {
  const index = new Map();
  const manifestPath = path.join(rootDir, 'content', 'public-assets.json');
  if (!fs.existsSync(manifestPath)) return index;
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const item of manifest.assets || []) {
      if (item.url && item.local) index.set(item.url, item.local);
    }
    for (const item of manifest.missing || []) {
      if (item.url && item.fallback) index.set(item.url, item.fallback);
    }
  } catch {}
  return index;
}

function isSvgBuffer(buffer, hint = '') {
  if (/\.svg(?:[?#]|$)/i.test(hint)) return true;
  const head = buffer.subarray(0, 512).toString('utf8').trimStart();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

async function convertToWebp(buffer, hint = '') {
  const sharp = getSharp();
  const svg = isSvgBuffer(buffer, hint);
  let quality = svg ? 92 : 86;
  let width = svg ? 1200 : 2400;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const pipeline = svg
      ? sharp(buffer, { density: 200 }).resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
      : sharp(buffer, { limitInputPixels: 40000000 }).rotate().resize({ width, withoutEnlargement: true });
    const webp = await pipeline.webp({ quality }).toBuffer();
    if (webp.length < MAX_WEBP_BYTES) return webp;
    quality = Math.max(60, quality - 12);
    width = Math.round(width * 0.75);
  }
  throw new Error('Converted WebP exceeds maximum size limit');
}

async function downloadImage(url, fetchImpl = fetch) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) {
        lastError = new Error('HTTP ' + response.status);
        if (response.status < 500) break;
        continue;
      }
      const contentType = String(response.headers.get('content-type') || '').toLowerCase();
      if (contentType && !/(?:image\/|octet-stream)/.test(contentType)) {
        throw new Error('Unexpected content-type: ' + contentType);
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > MAX_DOWNLOAD_BYTES) {
        throw new Error('Downloaded image is empty or exceeds size limit');
      }
      return bytes;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Download failed');
}

function listLocalImages() {
  const results = [];
  for (const dir of ['img', 'src/assets']) {
    const start = path.join(rootDir, dir);
    if (!fs.existsSync(start)) continue;
    const stack = [start];
    while (stack.length) {
      const current = stack.pop();
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile() && IMAGE_EXT_RE.test(entry.name)) {
          const rel = '/' + path.relative(rootDir, full).split(path.sep).join('/');
          results.push({ rel, full });
        }
      }
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

async function listSupabaseStorageObjects(client, bucket, prefix = '') {
  const collected = [];
  let offset = 0;
  while (true) {
    const { data, error } = await client.storage.from(bucket).list(prefix, { limit: 100, offset });
    if (error || !Array.isArray(data) || !data.length) break;
    for (const item of data) {
      const objectPath = prefix ? prefix + '/' + item.name : item.name;
      if (item.id === null) {
        collected.push(...await listSupabaseStorageObjects(client, bucket, objectPath));
      } else if (IMAGE_EXT_RE.test(item.name)) {
        collected.push({ bucket, path: objectPath, createdAt: item.created_at || null });
      }
    }
    if (data.length < 100) break;
    offset += data.length;
  }
  return collected;
}

function collectDocImageRefs(value, key, refs) {
  if (typeof value === 'string') {
    if (isImageReference(value)) refs.add(value.trim());
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectDocImageRefs(item, key, refs);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [childKey, childValue] of Object.entries(value)) {
      collectDocImageRefs(childValue, childKey, refs);
    }
  }
}

function rewriteDocImageRefs(value, key, urlMap) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const mapped = urlMap.get(trimmed);
    if (!mapped) return value;
    const absolute = key === 'ogImage' || /^https:\/\/(?:www\.)?smarttechllc\.am\//i.test(trimmed);
    return absolute ? SITE_ORIGIN + mapped : mapped;
  }
  if (Array.isArray(value)) {
    return value.map(item => rewriteDocImageRefs(item, key, urlMap));
  }
  if (value && typeof value === 'object') {
    const output = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      output[childKey] = rewriteDocImageRefs(childValue, childKey, urlMap);
    }
    return output;
  }
  return value;
}

async function migrateImages(options = {}) {
  const dryRun = Boolean(options.dryRun);
  const allLocal = options.allLocal !== false;
  const fetchImpl = options.fetch || fetch;
  const convert = options.convert || convertToWebp;
  const db = options.db || store.db();
  const transaction = options.transaction || store.transaction;
  const includeSupabase = options.includeSupabase !== false &&
    Boolean((process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY));

  const [docRows] = await db.query('SELECT name, body, revision FROM st_documents ORDER BY name');
  if (!docRows.length) {
    throw new Error('st_documents is empty. Run "npm run db -- migrate" and "npm run db -- import" first.');
  }

  const docs = new Map(docRows.map(row => [row.name, { body: store.decode(row.body), revision: row.revision }]));
  const [existingRows] = await db.query('SELECT id FROM st_media');
  const existingIds = new Set(existingRows.map(row => row.id));
  const assetIndex = loadPublicAssetIndex();

  const urlMap = new Map();
  const insertedIds = new Set();
  let reusedCount = 0;
  let totalWebpBytes = 0;
  const failed = [];
  const newAlbumPhotos = [];

  async function persistImage(rawBytes, hint, sourceKey) {
    const webp = await convert(rawBytes, hint);
    const id = mediaUuid(webp);
    const mediaPath = '/media/' + id + '.webp';
    totalWebpBytes += webp.length;
    if (!existingIds.has(id) && !insertedIds.has(id)) {
      if (!dryRun) {
        await db.execute('INSERT IGNORE INTO st_media(id, image) VALUES(?, ?)', [id, webp]);
      }
      insertedIds.add(id);
    } else {
      reusedCount += 1;
    }
    if (sourceKey) urlMap.set(sourceKey, mediaPath);
    return { id, mediaPath, bytes: webp.length };
  }

  // 1. Collect and migrate all image references from MySQL st_documents.
  const refs = new Set();
  for (const [, doc] of docs) collectDocImageRefs(doc.body, '', refs);

  for (const ref of refs) {
    try {
      const localViaManifest = assetIndex.get(ref);
      const localFile = safeLocalFile(localViaManifest || ref);
      let rawBytes;
      if (localFile) {
        rawBytes = fs.readFileSync(localFile);
      } else if (/^https?:\/\//i.test(ref)) {
        rawBytes = await downloadImage(ref, fetchImpl);
      } else {
        throw new Error('Local file not found');
      }
      await persistImage(rawBytes, localFile || ref, ref);
    } catch (err) {
      failed.push({ source: ref, error: err.message || String(err) });
    }
  }

  // 2. Also upload all local downloaded images in img/ and src/assets/ so nothing is missed.
  if (allLocal) {
    for (const file of listLocalImages()) {
      if (urlMap.has(file.rel)) continue;
      try {
        const rawBytes = fs.readFileSync(file.full);
        const saved = await persistImage(rawBytes, file.full, file.rel);
        if (file.rel.startsWith('/img/admin-album/')) {
          newAlbumPhotos.push({
            id: saved.id,
            image: saved.mediaPath,
            title: path.basename(file.rel, path.extname(file.rel)),
            caption: '',
            section: 'projects',
            createdAt: new Date().toISOString()
          });
        }
      } catch (err) {
        failed.push({ source: file.rel, error: err.message || String(err) });
      }
    }
  }

  // 3. Optionally migrate any additional uploaded images from Supabase Storage buckets & media_assets.
  let supabaseMigrated = 0;
  if (includeSupabase) {
    const { createClient } = require('@supabase/supabase-js');
    const sbUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbSecret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    const sb = createClient(sbUrl, sbSecret, { auth: { persistSession: false, autoRefreshToken: false } });
    const mediaMeta = new Map();
    const { data: metaRows } = await sb.from('media_assets').select('bucket_id,storage_path,original_name,metadata,created_at');
    for (const row of metaRows || []) {
      mediaMeta.set(row.bucket_id + '/' + row.storage_path, row);
    }
    for (const bucket of ['project-images', 'avatars']) {
      const objects = await listSupabaseStorageObjects(sb, bucket);
      for (const obj of objects) {
        const publicUrl = require('../lib/storage-url').publicStorageUrl(sbUrl, bucket, obj.path);
        if (urlMap.has(publicUrl)) continue;
        try {
          const { data: blob, error } = await sb.storage.from(bucket).download(obj.path);
          if (error || !blob) throw error || new Error('Download returned empty blob');
          const rawBytes = Buffer.from(await blob.arrayBuffer());
          const saved = await persistImage(rawBytes, obj.path, publicUrl);
          supabaseMigrated += 1;
          const meta = mediaMeta.get(bucket + '/' + obj.path);
          if (bucket === 'project-images' && (obj.path.startsWith('album/') || meta?.metadata?.source_path === 'album')) {
            newAlbumPhotos.push({
              id: saved.id,
              image: saved.mediaPath,
              title: String(meta?.metadata?.title || meta?.original_name || path.basename(obj.path)).slice(0, 90),
              caption: String(meta?.metadata?.caption || '').slice(0, 150),
              section: String(meta?.metadata?.section || 'projects').slice(0, 40),
              createdAt: meta?.created_at || obj.createdAt || new Date().toISOString()
            });
          }
        } catch (err) {
          failed.push({ source: bucket + '/' + obj.path, error: err.message || String(err) });
        }
      }
    }
  }

  // 4. Rewrite image references inside st_documents and validate before writing.
  const updates = [];
  for (const [name, doc] of docs) {
    let nextBody = rewriteDocImageRefs(doc.body, '', urlMap);
    if (name === 'photos' && Array.isArray(nextBody) && newAlbumPhotos.length) {
      const seenImages = new Set(nextBody.map(item => item?.image).filter(Boolean));
      const seenIds = new Set(nextBody.map(item => item?.id).filter(Boolean));
      const appended = [...nextBody];
      for (const photo of newAlbumPhotos) {
        if (seenImages.has(photo.image)) continue;
        const id = seenIds.has(photo.id) ? crypto.randomUUID() : photo.id;
        seenImages.add(photo.image);
        seenIds.add(id);
        appended.push({ ...photo, id });
      }
      nextBody = appended;
    }
    const beforeJson = JSON.stringify(doc.body);
    const afterJson = JSON.stringify(nextBody);
    if (beforeJson !== afterJson) {
      store.validate(name, nextBody);
      updates.push({ name, previous: doc.body, next: nextBody });
    }
  }

  if (!dryRun && updates.length) {
    await transaction(async conn => {
      for (const item of updates) {
        await conn.execute('UPDATE st_documents SET body = ?, revision = revision + 1 WHERE name = ?',
          [JSON.stringify(item.next), item.name]);
        await store.audit(conn, 'cli', 'migrate-images', item.name, item.previous);
      }
    });
  }

  return {
    dryRun,
    referencedSources: refs.size,
    mappedSources: urlMap.size,
    insertedMedia: insertedIds.size,
    reusedMedia: reusedCount,
    supabaseMigrated,
    updatedDocuments: updates.map(u => u.name),
    totalWebpMB: Number((totalWebpBytes / 1024 / 1024).toFixed(2)),
    failed
  };
}

module.exports = {
  mediaUuid,
  isImageReference,
  convertToWebp,
  rewriteDocImageRefs,
  migrateImages
};

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  migrateImages({
    dryRun: args.has('--dry-run'),
    allLocal: !args.has('--referenced-only'),
    includeSupabase: !args.has('--no-supabase')
  })
    .then(summary => {
      console.log(JSON.stringify(summary, null, 2));
      if (summary.failed.length) {
        console.error('Completed with ' + summary.failed.length + ' failed image(s).');
        process.exitCode = 1;
      }
    })
    .catch(err => {
      console.error(err.code || err.message);
      process.exitCode = 1;
    })
    .finally(store.close);
}
