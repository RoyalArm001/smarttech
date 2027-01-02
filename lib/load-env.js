'use strict';
const fs = require('node:fs');

function parseEnvLine(line) {
  const trimmed = String(line || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  const cleaned = trimmed.replace(/^export\s+/, '');
  const equalsIndex = cleaned.indexOf('=');
  if (equalsIndex <= 0) return null;
  const key = cleaned.slice(0, equalsIndex).trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return null;
  let raw = cleaned.slice(equalsIndex + 1).trim();
  if (!raw) return { key, value: '' };
  const quote = raw[0];
  if (quote === '"' || quote === "'") {
    const closeIndex = raw.indexOf(quote, 1);
    if (closeIndex > 0) {
      const rest = raw.slice(closeIndex + 1).trim();
      if (!rest || rest.startsWith('#')) {
        return { key, value: raw.slice(1, closeIndex) };
      }
    }
  }
  // Only treat '#' preceded by whitespace as an inline comment so unquoted passwords containing '#' stay intact.
  return { key, value: raw.replace(/\s+#.*$/, '').trim() };
}

function loadEnvFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return false;
  const content = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  for (const line of content.split(/\r?\n/)) {
    const parsed = parseEnvLine(line);
    if (!parsed) continue;
    const current = process.env[parsed.key];
    if (current !== undefined && String(current).trim() !== '') continue;
    process.env[parsed.key] = parsed.value;
  }
  return true;
}

module.exports = { parseEnvLine, loadEnvFile };
