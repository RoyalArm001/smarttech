'use strict';
const crypto = require('node:crypto');
const store = require('./mysql-store');
const { createSessionCipher, timingSafeEqualString } = require('./staff-crypto');
const { normalizeResume } = require('./profile-resume');

const USER_TTL_MS = 8 * 60 * 60 * 1000;
let sharpModule = null;
try { sharpModule = require('sharp'); } catch {}

function getMemberCipher() {
  const secret = process.env.SESSION_SECRET || '';
  if (typeof secret !== 'string' || secret.length < 32 || new Set(secret).size < 8) return null;
  return createSessionCipher(secret, 'smarttech-member-session-v1');
}

function cleanText(value, maxLength) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function normalizeLink(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length > 600) throw Object.assign(new Error('Հղումը չափազանց երկար է։'), { statusCode: 400 });
  const url = new URL(text);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw Object.assign(new Error('Օգտագործեք http:// կամ https:// հղում։'), { statusCode: 400 });
  }
  return url.href;
}

function normalizeAvatarUrl(value) {
  const text = cleanText(value, 512);
  if (!text) return '';
  if (/^\/media\/[a-f0-9-]{36}\.webp$/i.test(text)) return text;
  if (/^\/(?:img|src\/assets)\/[^\s"'<>]+$/i.test(text)) return text;
  if (/^https:\/\/[^\s"'<>]+$/i.test(text)) return text;
  return '';
}

function formatPublicProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email || '',
    full_name: row.full_name || '',
    username: row.username || '',
    avatar_url: row.avatar_url || '',
    bio: row.bio || '',
    phone: row.phone || '',
    role: row.role || 'member',
    is_active: !row.blocked,
    website: row.website || '',
    social_links: row.social_links ? store.decode(row.social_links) : {},
    resume: normalizeResume(row.resume ? store.decode(row.resume) : {})
  };
}

async function login(emailInput, password) {
  const cipher = getMemberCipher();
  if (!cipher) throw Object.assign(new Error('Authentication unavailable'), { statusCode: 503 });
  const email = cleanText(emailInput, 254).toLowerCase();
  if (!email || typeof password !== 'string' || password.length < 8 || password.length > 256) {
    return { status: 400, error: 'Email and password are required.' };
  }
  const [[row]] = await store.db().execute('SELECT * FROM st_members WHERE email=?', [email]);
  const parts = typeof row?.password_hash === 'string' ? row.password_hash.split(':') : [];
  const salt = parts.length === 2 && parts[0] ? parts[0] : undefined;
  let hash = '';
  try {
    hash = await store.memberPasswordHash(password, salt);
  } catch {
    return { status: 401, error: 'Invalid credentials.' };
  }
  if (!row || !row.password_hash || !timingSafeEqualString(hash, row.password_hash)) {
    return { status: 401, error: 'Invalid credentials.' };
  }
  if (row.blocked) {
    return { status: 403, error: 'Account is not active' };
  }
  const expiresAt = Date.now() + USER_TTL_MS;
  const token = cipher.seal([row.id, Number(row.generation || 1), expiresAt, crypto.randomUUID()]);
  return {
    status: 200,
    token,
    expiresAt,
    user: {
      id: row.id,
      email: row.email,
      full_name: row.full_name || null,
      username: row.username || '',
      role: row.role || 'member'
    }
  };
}

async function getSession(token) {
  const cipher = getMemberCipher();
  if (!cipher || !token) return null;
  const payload = cipher.open(token);
  if (!payload) return null;
  const [userId, generation, expiresAt] = payload;
  if (typeof userId !== 'string' || !Number.isSafeInteger(generation) || expiresAt <= Date.now()) return null;
  const [[row]] = await store.db().execute(
    'SELECT id,email,full_name,username,role,blocked,generation FROM st_members WHERE id=?',
    [userId]
  );
  if (!row || row.blocked || Number(row.generation || 1) !== generation) return null;
  return {
    userId: row.id,
    email: row.email || '',
    full_name: row.full_name || null,
    username: row.username || '',
    role: row.role || 'member',
    expiresAt
  };
}

async function logout(token) {
  const session = await getSession(token);
  if (!session) return;
  await store.db().execute('UPDATE st_members SET generation=generation+1 WHERE id=?', [session.userId]);
}

async function getPrivateProfile(userId) {
  const [[row]] = await store.db().execute('SELECT * FROM st_members WHERE id=?', [userId]);
  if (!row || row.blocked) return null;
  const profile = formatPublicProfile(row);
  if (row.employee_id) {
    const [[teamDoc]] = await store.db().execute('SELECT body FROM st_documents WHERE name=?', ['team']);
    if (teamDoc) {
      const team = store.decode(teamDoc.body);
      const member = Array.isArray(team) ? team.find(item => item && item.id === row.employee_id) : null;
      if (member) {
        profile.position = member.title || '';
        profile.department = member.department || '';
      }
    }
  }
  return profile;
}

async function updatePrivateProfile(userId, data) {
  const [[current]] = await store.db().execute('SELECT * FROM st_members WHERE id=?', [userId]);
  if (!current || current.blocked) throw Object.assign(new Error('Profile not found'), { statusCode: 404 });

  const links = {};
  if (data.resume !== undefined) links.resume = normalizeResume(data.resume);
  if (data.website !== undefined) links.website = normalizeLink(data.website);
  if (data.social_links !== undefined) {
    links.social_links = {};
    for (const network of ['facebook', 'instagram', 'linkedin', 'telegram', 'github', 'youtube', 'whatsapp']) {
      links.social_links[network] = normalizeLink(data.social_links && data.social_links[network]);
    }
  }

  let passwordHash = current.password_hash;
  let nextGeneration = Number(current.generation || 1);
  if (data.newPassword) {
    const pw = String(data.newPassword);
    if (pw.length < 8 || pw.length > 256) {
      throw Object.assign(new Error('Password must contain at least 8 characters'), { statusCode: 400 });
    }
    passwordHash = await store.memberPasswordHash(pw);
    nextGeneration += 1;
  }

  const nextFullName = data.full_name !== undefined ? cleanText(data.full_name, 140) : (current.full_name || '');
  const nextUsername = data.username !== undefined
    ? cleanText(data.username, 80).toLowerCase().replace(/[^a-z0-9._-]/g, '')
    : (current.username || '');
  if (nextUsername && !/^[a-z0-9][a-z0-9._-]{2,79}$/.test(nextUsername)) {
    throw Object.assign(new Error('Username must contain 3-80 latin characters'), { statusCode: 400 });
  }
  const nextAvatar = data.picture !== undefined ? normalizeAvatarUrl(data.picture) : (current.avatar_url || '');
  const nextBio = data.message !== undefined ? cleanText(data.message, 1000) : (current.bio || '');
  const nextPhone = data.phone !== undefined ? cleanText(data.phone, 60) : (current.phone || '');
  const nextWebsite = links.website !== undefined ? links.website : (current.website || '');
  const nextSocials = links.social_links !== undefined
    ? links.social_links
    : (current.social_links ? store.decode(current.social_links) : {});
  const nextResume = links.resume !== undefined
    ? links.resume
    : (current.resume ? store.decode(current.resume) : {});

  await store.transaction(async conn => {
    await conn.execute(
      'UPDATE st_members SET full_name=?, username=?, avatar_url=?, bio=?, phone=?, website=?, social_links=?, resume=?, password_hash=?, generation=? WHERE id=?',
      [
        nextFullName,
        nextUsername || null,
        nextAvatar,
        nextBio,
        nextPhone,
        nextWebsite,
        JSON.stringify(nextSocials),
        JSON.stringify(nextResume),
        passwordHash,
        nextGeneration,
        userId
      ]
    );

    if (current.employee_id) {
      const [[teamDoc]] = await conn.execute('SELECT body FROM st_documents WHERE name=? FOR UPDATE', ['team']);
      if (teamDoc) {
        const team = store.decode(teamDoc.body);
        if (Array.isArray(team)) {
          let changed = false;
          const nextTeam = team.map(member => {
            if (!member || member.id !== current.employee_id) return member;
            changed = true;
            const socials = Object.entries({ ...nextSocials, website: nextWebsite })
              .filter(([, href]) => href)
              .map(([label, href]) => ({ label, href, type: label }));
            return {
              ...member,
              fullName: nextFullName,
              username: nextUsername || '',
              phone: nextPhone,
              email: current.email || member.email || '',
              image: nextAvatar || member.image || '',
              text: nextBio,
              resume: nextResume,
              socials
            };
          });
          if (changed) {
            store.validate('team', nextTeam);
            await conn.execute('UPDATE st_documents SET body=?, revision=revision+1 WHERE name=?', [JSON.stringify(nextTeam), 'team']);
          }
        }
      }
    }
    await store.audit(conn, current.email || userId, 'profile-update', userId);
  });

  return getPrivateProfile(userId);
}

async function getPublicProfile(usernameInput) {
  const username = cleanText(usernameInput, 80).toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,79}$/.test(username)) {
    throw Object.assign(new Error('Invalid username'), { statusCode: 400 });
  }
  const [[row]] = await store.db().execute('SELECT * FROM st_members WHERE username=? AND blocked=0', [username]);
  return formatPublicProfile(row);
}

async function saveAvatar(upload, actorId) {
  if (!sharpModule) throw Object.assign(new Error('Image processing is unavailable'), { statusCode: 503 });
  const mime = cleanText(upload && upload.mime, 80).toLowerCase();
  const dataUrl = String((upload && upload.data) || '');
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  const detected = cleanText(match ? match[1] : mime, 80).toLowerCase();
  const base64 = match ? match[2] : dataUrl;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(detected) || (mime && mime !== detected)) {
    throw Object.assign(new Error('Only JPG, PNG and WEBP images are allowed'), { statusCode: 400 });
  }
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(base64) || base64.length > Math.ceil(7 * 1024 * 1024 * 1.38)) {
    throw Object.assign(new Error('Image data is invalid or too large'), { statusCode: 400 });
  }
  const source = Buffer.from(base64, 'base64');
  if (!source.length || source.length > 7 * 1024 * 1024) {
    throw Object.assign(new Error('Image size must be 7 MB or less'), { statusCode: 400 });
  }
  const optimized = await sharpModule(source, { failOn: 'warning', limitInputPixels: 40000000 })
    .rotate()
    .resize({ width: 1800, height: 1400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer()
    .catch(() => { throw Object.assign(new Error('Invalid image'), { statusCode: 400 }); });

  if (optimized.length >= 3500000) {
    throw Object.assign(new Error('Image is too large'), { statusCode: 400 });
  }
  const id = crypto.randomUUID();
  await store.transaction(async conn => {
    await conn.execute('INSERT INTO st_media(id, image) VALUES(?, ?)', [id, optimized]);
    await store.audit(conn, String(actorId || 'member'), 'avatar-upload', id);
  });
  return { id, url: '/media/' + id + '.webp' };
}

module.exports = {
  login,
  getSession,
  logout,
  getPrivateProfile,
  updatePrivateProfile,
  getPublicProfile,
  saveAvatar
};
