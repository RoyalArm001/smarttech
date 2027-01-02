'use strict';
const crypto = require('node:crypto');

const HKDF_SALT = Buffer.from('smarttech-hkdf-v1', 'utf8');
const IV_BYTES = 12;
const TAG_BYTES = 16;

function assertStrongSecret(secret) {
  if (typeof secret !== 'string' || secret.length < 32 || new Set(secret).size < 8) {
    throw Object.assign(Error('Invalid SESSION_SECRET'), { status: 500 });
  }
}

function deriveDomainKey(secret, domain) {
  assertStrongSecret(secret);
  const raw = crypto.hkdfSync('sha256', Buffer.from(secret, 'utf8'), HKDF_SALT, Buffer.from(domain, 'utf8'), 32);
  return Buffer.from(raw);
}

function timingSafeEqualString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signHmac(key, value) {
  return crypto.createHmac('sha256', key).update(String(value)).digest('base64url');
}

function verifyHmac(key, value, signature) {
  if (typeof signature !== 'string' || !signature) return false;
  return timingSafeEqualString(signHmac(key, value), signature);
}

function createSessionCipher(secret, aadContext) {
  const sessionKey = deriveDomainKey(secret, 'staff-session-aes-256-gcm-v2');
  const csrfKey = deriveDomainKey(secret, 'staff-csrf-hmac-sha256-v2');
  const aad = Buffer.from(String(aadContext || 'smarttech-staff-v2'), 'utf8');

  function seal(payload) {
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv('aes-256-gcm', sessionKey, iv);
    cipher.setAAD(aad);
    const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      'v2',
      iv.toString('base64url'),
      ciphertext.toString('base64url'),
      tag.toString('base64url')
    ].join('.');
  }

  function open(token) {
    if (typeof token !== 'string' || token.length > 2048) return null;
    const parts = token.split('.');
    if (parts.length !== 4 || parts[0] !== 'v2') return null;
    try {
      const iv = Buffer.from(parts[1], 'base64url');
      const ciphertext = Buffer.from(parts[2], 'base64url');
      const tag = Buffer.from(parts[3], 'base64url');
      if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES || !ciphertext.length) return null;
      const decipher = crypto.createDecipheriv('aes-256-gcm', sessionKey, iv);
      decipher.setAAD(aad);
      decipher.setAuthTag(tag);
      const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
      const parsed = JSON.parse(plaintext);
      if (!Array.isArray(parsed) || parsed.length < 3) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function csrfToken(sessionToken) {
    return signHmac(csrfKey, sessionToken);
  }

  function verifyCsrf(sessionToken, candidate) {
    if (typeof sessionToken !== 'string' || !sessionToken) return false;
    return verifyHmac(csrfKey, sessionToken, candidate);
  }

  return { seal, open, csrfToken, verifyCsrf };
}

function policyCanonical(policy) {
  return JSON.stringify({
    autoUpdate: Boolean(policy.autoUpdate),
    updatedAt: policy.updatedAt || null,
    updatedBy: policy.updatedBy || null
  });
}

function signPolicy(secret, policy) {
  const key = deriveDomainKey(secret, 'staff-policy-hmac-sha256-v1');
  return signHmac(key, policyCanonical(policy));
}

function verifyPolicySignature(secret, policy) {
  if (!policy || typeof policy.sig !== 'string' || !secret) return false;
  try {
    const key = deriveDomainKey(secret, 'staff-policy-hmac-sha256-v1');
    return verifyHmac(key, policyCanonical(policy), policy.sig);
  } catch {
    return false;
  }
}

module.exports = {
  assertStrongSecret,
  deriveDomainKey,
  timingSafeEqualString,
  signHmac,
  verifyHmac,
  createSessionCipher,
  signPolicy,
  verifyPolicySignature
};
