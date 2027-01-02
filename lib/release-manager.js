'use strict';
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs');
const path = require('node:path');
const { compatible } = require('../scripts/update-release.cjs');
const { signPolicy, verifyPolicySignature } = require('./staff-crypto');

const execFileAsync = promisify(execFile);
const LOCK_STALE_MS = 5 * 60 * 1000;
const SAFE_TAG_RE = /^[A-Za-z0-9][A-Za-z0-9._\/-]{0,120}$/;
const SAFE_SHA_RE = /^[0-9a-f]{40,64}$/i;
const SAFE_REMOTE_RE = /^(?:https:\/\/|ssh:\/\/|git@)[A-Za-z0-9._:@\/-]+$/;

function buildGitEnv() {
  const env = {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
    GCM_INTERACTIVE: 'never'
  };
  if (process.platform !== 'win32') {
    const cpanelBin = '/usr/local/cpanel/3rdparty/bin';
    const currentPath = String(env.PATH || '');
    if (!currentPath.split(':').includes(cpanelBin)) {
      env.PATH = currentPath ? `${cpanelBin}:${currentPath}` : cpanelBin;
    }
  }
  return env;
}

function failSafe(message, status = 400) {
  return Object.assign(new Error(message), { safe: true, status });
}

function createReleaseManager(options = {}) {
  const root = path.resolve(options.root || path.resolve(__dirname, '..'));
  const tmpDir = path.join(root, 'tmp');
  const pendingFile = path.join(tmpDir, '.smarttech-restart-pending');
  const restartFile = path.join(tmpDir, 'restart.txt');
  const policyFile = path.join(root, 'admin', 'data', 'update-policy.json');
  const gitBinary = options.gitBinary || 'git';
  let activePromise = null;

  async function git(...args) {
    const { stdout } = await execFileAsync(gitBinary, args, {
      cwd: root,
      encoding: 'utf8',
      timeout: 45000,
      maxBuffer: 16 * 1024 * 1024,
      env: buildGitEnv()
    });
    return String(stdout || '').trim();
  }

  function readPackageVersion() {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
      return String(pkg.version || '0.0.0');
    } catch {
      return '0.0.0';
    }
  }

  function getPolicy() {
    const defaults = { autoUpdate: true, updatedAt: null, updatedBy: null, integrityOk: true };
    if (fs.lstatSync(policyFile, { throwIfNoEntry: false })?.isSymbolicLink()) {
      return { autoUpdate: false, updatedAt: null, updatedBy: null, integrityOk: false };
    }
    if (!fs.existsSync(policyFile)) return defaults;
    try {
      const parsed = JSON.parse(fs.readFileSync(policyFile, 'utf8'));
      const secret = process.env.SESSION_SECRET;
      const hasSig = typeof parsed?.sig === 'string' && parsed.sig.length > 0;
      const hasStrongSecret = typeof secret === 'string' && secret.length >= 32 && new Set(secret).size >= 8;
      if (hasSig && hasStrongSecret && !verifyPolicySignature(secret, parsed)) {
        return { autoUpdate: false, updatedAt: parsed?.updatedAt || null, updatedBy: parsed?.updatedBy || null, integrityOk: false };
      }
      return {
        autoUpdate: parsed?.autoUpdate !== false,
        updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null,
        updatedBy: typeof parsed?.updatedBy === 'string' ? parsed.updatedBy : null,
        integrityOk: true
      };
    } catch {
      return { autoUpdate: false, updatedAt: null, updatedBy: null, integrityOk: false };
    }
  }

  function setPolicy(autoUpdate, actor) {
    if (typeof autoUpdate !== 'boolean') throw failSafe('Invalid auto-update setting', 400);
    const dataDir = path.dirname(policyFile);
    if (fs.lstatSync(dataDir, { throwIfNoEntry: false })?.isSymbolicLink() ||
        fs.lstatSync(policyFile, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw failSafe('Invalid policy path', 500);
    }
    fs.mkdirSync(dataDir, { recursive: true });
    const next = {
      autoUpdate,
      updatedAt: new Date().toISOString(),
      updatedBy: String(actor || 'owner')
    };
    const secret = process.env.SESSION_SECRET;
    if (typeof secret === 'string' && secret.length >= 32 && new Set(secret).size >= 8) {
      next.sig = signPolicy(secret, next);
    }
    const temp = policyFile + '.' + process.pid + '.' + Date.now() + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(next, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(temp, policyFile);
    return { autoUpdate: next.autoUpdate, updatedAt: next.updatedAt, updatedBy: next.updatedBy, integrityOk: true };
  }

  function readRestartInfo() {
    const restartStat = fs.lstatSync(restartFile, { throwIfNoEntry: false });
    const pendingExists = fs.existsSync(pendingFile);
    return {
      lastRestartAt: restartStat && restartStat.isFile() ? restartStat.mtime.toISOString() : null,
      pendingRestart: pendingExists
    };
  }

  function requestRestartInternal(clearPending = true) {
    if (fs.lstatSync(tmpDir, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw failSafe('Invalid Passenger tmp directory', 500);
    }
    fs.mkdirSync(tmpDir, { recursive: true });
    if (fs.lstatSync(restartFile, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw failSafe('Invalid Passenger restart path', 500);
    }
    const now = new Date();
    fs.closeSync(fs.openSync(restartFile, 'a'));
    fs.utimesSync(restartFile, now, now);
    if (clearPending && fs.existsSync(pendingFile)) {
      fs.unlinkSync(pendingFile);
    }
    return { restartedAt: now.toISOString() };
  }

  async function inspectGitCheckout() {
    if (!fs.existsSync(path.join(root, '.git'))) {
      return { gitAvailable: false, reason: 'Git repository not found (uploaded archive cannot self-update).' };
    }
    try {
      const prefix = await git('rev-parse', '--show-prefix');
      if (prefix !== '') {
        return { gitAvailable: true, canOperate: false, reason: 'Application is not at Git repository root.' };
      }
      const branch = await git('branch', '--show-current');
      const commit = await git('rev-parse', 'HEAD');
      const dirty = Boolean(await git('status', '--porcelain', '--untracked-files=no'));
      let currentTag = null;
      try {
        currentTag = await git('describe', '--tags', '--exact-match', 'HEAD');
      } catch {
        currentTag = null;
      }
      const logRaw = await git('log', '-n', '8', '--format=%h%x09%cs%x09%s');
      const recentCommits = logRaw
        ? logRaw.split(/\r?\n/).filter(Boolean).map(line => {
            const [hash, date, ...rest] = line.split('\t');
            return { hash, date, subject: rest.join('\t') };
          })
        : [];
      let hasOrigin = false;
      let remoteSafe = false;
      try {
        const remoteUrl = await git('remote', 'get-url', 'origin');
        hasOrigin = Boolean(remoteUrl);
        remoteSafe = SAFE_REMOTE_RE.test(remoteUrl) || Boolean(options.allowLocalRemote);
      } catch {
        hasOrigin = false;
      }
      let reason = null;
      if (branch !== 'main') reason = 'SmartTech updates require branch main (current: ' + (branch || 'detached') + ').';
      else if (dirty) reason = 'Local tracked file edits detected. Clean working tree before updating.';
      else if (!hasOrigin) reason = 'Git remote "origin" is not configured.';
      else if (!remoteSafe) reason = 'Git remote URL scheme is not allowed for automatic updates.';

      return {
        gitAvailable: true,
        canOperate: !reason,
        reason,
        branch: branch || 'detached',
        commit,
        currentTag,
        clean: !dirty,
        hasOrigin: hasOrigin && remoteSafe,
        recentCommits
      };
    } catch {
      return { gitAvailable: false, canOperate: false, reason: 'Git is unavailable in this environment.' };
    }
  }

  async function resolveNextRelease(beforeCommit) {
    await git('fetch', '--no-tags', 'origin', 'refs/heads/main:refs/remotes/origin/main');
    const main = await git('rev-parse', 'refs/remotes/origin/main');
    const base = await git('merge-base', beforeCommit, main);
    if (base !== beforeCommit) {
      throw failSafe('Local main has diverged from origin/main', 409);
    }
    const untaggedAheadRaw = beforeCommit === main
      ? '0'
      : await git('rev-list', '--count', beforeCommit + '..' + main);
    const untaggedAheadCount = Number(untaggedAheadRaw || 0);
    if (beforeCommit === main) {
      return { upToDate: true, untaggedAheadCount: 0, release: null };
    }

    const lsTags = await git('ls-remote', '--tags', 'origin');
    const tags = new Map();
    for (const line of lsTags.split(/\r?\n/)) {
      if (!line) continue;
      const [id, ref] = line.split('\t');
      if (!ref || !ref.startsWith('refs/tags/')) continue;
      const name = ref.slice('refs/tags/'.length).replace(/\^\{\}$/, '');
      if (ref.endsWith('^{}') || !tags.has(name)) tags.set(name, id);
    }
    const byCommit = new Map();
    for (const [name, id] of tags) byCommit.set(id, name);

    const revList = await git('rev-list', '--first-parent', beforeCommit + '..' + main);
    const target = revList.split(/\r?\n/).find(id => byCommit.has(id));
    if (!target) {
      return { upToDate: true, untaggedAheadCount, release: null };
    }

    const ffBase = await git('merge-base', beforeCommit, target);
    if (ffBase !== beforeCommit) {
      throw failSafe('Release is not a fast-forward', 409);
    }
    const tag = byCommit.get(target);
    if (!SAFE_SHA_RE.test(target) || !SAFE_TAG_RE.test(tag) || tag.includes('..') || tag.endsWith('.lock') || tag.endsWith('/')) {
      throw failSafe('Invalid release tag or commit identifier', 400);
    }
    const ref = 'refs/tags/' + tag;
    await git('fetch', '--no-tags', 'origin', '--', ref + ':' + ref);
    const verifiedTarget = await git('rev-parse', ref + '^{commit}');
    if (verifiedTarget !== target) {
      throw failSafe('Remote tag changed during update check', 409);
    }

    const readJson = async (rev, file) => JSON.parse(await git('show', rev + ':' + file));
    const currentPkg = await readJson(beforeCommit, 'package.json');
    const targetPkg = await readJson(target, 'package.json');
    const currentLock = await readJson(beforeCommit, 'package-lock.json');
    const targetLock = await readJson(target, 'package-lock.json');

    const sqlDiff = await git('diff', '--name-only', beforeCommit, target, '--', 'sql/mysql');
    const vendorDiff = await git('diff', '--name-only', beforeCommit, target, '--', 'vendor');
    const deps = p => [p.dependencies, p.devDependencies, p.optionalDependencies, p.peerDependencies, p.overrides, p.engines];
    const depsChanged = JSON.stringify(deps(currentPkg)) !== JSON.stringify(deps(targetPkg)) ||
      Boolean(vendorDiff) || !compatible(currentLock, targetLock);
    const privatePaths = await git('ls-tree', '-r', '--name-only', target, '--', '.env', '.env.local', 'node_modules', 'admin/data', 'tmp');
    const allChanged = await git('diff', '--name-only', beforeCommit, target);
    const changedFiles = allChanged ? allChanged.split(/\r?\n/).filter(Boolean).length : 0;

    let blockedReason = null;
    if (privatePaths) blockedReason = 'Refusing a release that includes private runtime paths.';
    else if (sqlDiff) blockedReason = 'Database migrations detected (sql/mysql). Run npm run db -- migrate manually.';
    else if (depsChanged) blockedReason = 'Dependency changes detected (package.json). Run npm ci on server.';

    return {
      upToDate: false,
      untaggedAheadCount,
      release: {
        tag,
        commit: target,
        version: String(targetPkg.version || ''),
        changedFiles,
        requiresMigrations: Boolean(sqlDiff),
        requiresDependencies: depsChanged,
        includesPrivatePaths: Boolean(privatePaths),
        safeToApply: !blockedReason,
        blockedReason
      }
    };
  }

  async function getStatus({ fetchRemote = false } = {}) {
    const policy = getPolicy();
    const restart = readRestartInfo();
    const checkout = await inspectGitCheckout();
    const status = {
      version: readPackageVersion(),
      ...checkout,
      ...policy,
      ...restart,
      remoteChecked: false,
      upToDate: null,
      untaggedAheadCount: 0,
      available: null,
      error: null
    };
    if (!fetchRemote || !checkout.gitAvailable || !checkout.hasOrigin) {
      return status;
    }
    try {
      const checked = await resolveNextRelease(checkout.commit);
      status.remoteChecked = true;
      status.upToDate = checked.upToDate;
      status.untaggedAheadCount = checked.untaggedAheadCount;
      status.available = checked.release;
    } catch (err) {
      status.remoteChecked = true;
      status.error = err?.safe ? err.message : 'Failed to fetch updates from origin.';
    }
    return status;
  }

  async function withUpdateLock(work) {
    if (activePromise) throw failSafe('An update is already in progress.', 409);
    let gitDir;
    try {
      gitDir = path.resolve(root, await git('rev-parse', '--git-dir'));
    } catch {
      throw failSafe('Git repository not found.', 400);
    }
    const lockPath = path.join(gitDir, 'smarttech-panel-update.lock');
    const existing = fs.lstatSync(lockPath, { throwIfNoEntry: false });
    if (existing && Date.now() - existing.mtimeMs > LOCK_STALE_MS) {
      fs.unlinkSync(lockPath);
    }
    let fd;
    try {
      fd = fs.openSync(lockPath, 'wx', 0o600);
      fs.writeFileSync(fd, String(process.pid));
      fs.closeSync(fd);
      fd = null;
    } catch (err) {
      if (err && err.code === 'EEXIST') throw failSafe('An update is already running.', 409);
      throw err;
    }
    activePromise = (async () => {
      try {
        return await work();
      } finally {
        if (fd !== null) try { fs.closeSync(fd); } catch {}
        try { fs.unlinkSync(lockPath); } catch {}
        activePromise = null;
      }
    })();
    return activePromise;
  }

  async function applyUpdate() {
    return withUpdateLock(async () => {
      const checkout = await inspectGitCheckout();
      if (!checkout.gitAvailable) throw failSafe(checkout.reason || 'Git repository unavailable.', 400);
      if (!checkout.canOperate) throw failSafe(checkout.reason, 409);

      if (fs.existsSync(pendingFile)) {
        const stat = fs.lstatSync(pendingFile);
        if (!stat.isFile()) throw failSafe('Invalid pending restart marker', 500);
        if (fs.readFileSync(pendingFile, 'utf8') === checkout.commit) {
          const restarted = requestRestartInternal(true);
          return { recovered: true, updated: false, from: checkout.commit, to: checkout.commit, ...restarted };
        }
        fs.unlinkSync(pendingFile);
      }

      const checked = await resolveNextRelease(checkout.commit);
      if (checked.upToDate || !checked.release) {
        return { updated: false, upToDate: true, from: checkout.commit, to: checkout.commit };
      }
      const { release } = checked;
      if (!release.safeToApply) {
        throw failSafe(release.blockedReason || 'Release requires manual intervention.', 409);
      }

      const recheckDirty = Boolean(await git('status', '--porcelain', '--untracked-files=no'));
      const recheckHead = await git('rev-parse', 'HEAD');
      if (recheckDirty || recheckHead !== checkout.commit) {
        throw failSafe('Checkout state changed during update.', 409);
      }

      if (fs.lstatSync(tmpDir, { throwIfNoEntry: false })?.isSymbolicLink()) {
        throw failSafe('Invalid Passenger tmp directory', 500);
      }
      fs.mkdirSync(tmpDir, { recursive: true });
      fs.writeFileSync(pendingFile, release.commit, { flag: 'wx' });
      await git('merge', '--ff-only', '--no-overwrite-ignore', release.commit);
      const restarted = requestRestartInternal(true);
      return {
        updated: true,
        tag: release.tag,
        version: release.version,
        from: checkout.commit,
        to: release.commit,
        ...restarted
      };
    });
  }

  return {
    getPolicy,
    setPolicy,
    getStatus,
    applyUpdate,
    requestRestart: () => requestRestartInternal(false)
  };
}

module.exports = { createReleaseManager };
