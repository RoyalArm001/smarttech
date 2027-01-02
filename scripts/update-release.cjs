'use strict';
// cPanel cron runs this from a Git checkout, never from an HTTP endpoint.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
// A standalone cPanel copy can bootstrap a checkout that predates the updater.
const standalone=require.main===module && process.argv[3]==='--from-cwd';
const root=standalone ? process.cwd() : path.resolve(__dirname,'..');
const git=(...args)=>execFileSync('git',args,{
  cwd:root, encoding:'utf8', timeout:90000, maxBuffer:16*1024*1024,
  env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'},
  stdio:['ignore','pipe','pipe']
}).trim();
function requireCondition(ok,reason) {
  if (!ok) throw Object.assign(Error(reason),{safe:true});
}
function compatible(current,next) {
  const ignoreVersion=({version,...rest})=>rest;
  const normalize=lock=>({...ignoreVersion(lock),packages:{...lock.packages,'':ignoreVersion(lock.packages[''])}});
  return JSON.stringify(normalize(current))===JSON.stringify(normalize(next));
}
const tmp=path.join(root,'tmp');
const pending=path.join(tmp,'.smarttech-restart-pending');
const restart=path.join(tmp,'restart.txt');
const policyFile=path.join(root,'admin','data','update-policy.json');
function isCronPaused() {
  if (fs.lstatSync(policyFile,{throwIfNoEntry:false})?.isSymbolicLink()) return true;
  if (!fs.existsSync(policyFile)) return false;
  try {
    const parsed=JSON.parse(fs.readFileSync(policyFile,'utf8'));
    const secret=process.env.SESSION_SECRET;
    if (typeof parsed?.sig==='string' && typeof secret==='string' && secret.length>=32 && new Set(secret).size>=8) {
      const key=Buffer.from(crypto.hkdfSync('sha256',Buffer.from(secret,'utf8'),Buffer.from('smarttech-hkdf-v1','utf8'),Buffer.from('staff-policy-hmac-sha256-v1','utf8'),32));
      const canonical=JSON.stringify({autoUpdate:Boolean(parsed.autoUpdate),updatedAt:parsed.updatedAt||null,updatedBy:parsed.updatedBy||null});
      const expected=crypto.createHmac('sha256',key).update(canonical).digest('base64url');
      if (expected.length!==parsed.sig.length || !crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(parsed.sig))) return true;
    }
    return parsed?.autoUpdate === false;
  }
  catch { return true; }
}
function isPanelLockActive() {
  try {
    const gitDir=path.resolve(root,git('rev-parse','--git-dir'));
    const stat=fs.lstatSync(path.join(gitDir,'smarttech-panel-update.lock'),{throwIfNoEntry:false});
    return Boolean(stat && Date.now()-stat.mtimeMs < 5*60*1000);
  } catch { return false; }
}
function requestRestart() {
  requireCondition(!fs.lstatSync(restart,{throwIfNoEntry:false})?.isSymbolicLink(),'Invalid Passenger restart path');
  const now=new Date();
  fs.closeSync(fs.openSync(restart,'a'));
  fs.utimesSync(restart,now,now);
  fs.unlinkSync(pending);
}
function nextRelease(before) {
  git('fetch','--no-tags','origin','refs/heads/main:refs/remotes/origin/main');
  const main=git('rev-parse','refs/remotes/origin/main');
  requireCondition(git('merge-base',before,main)===before,'Local main has diverged from origin/main');
  if (before===main) return null;

  // Only remote tags count. Annotated tags advertise their commit on a second ^{} line.
  const tags=new Map();
  for (const line of git('ls-remote','--tags','origin').split('\n')) {
    if (!line) continue;
    const [id,ref]=line.split('\t');
    const name=ref.slice('refs/tags/'.length).replace(/\^\{\}$/,'');
    if (ref.endsWith('^{}') || !tags.has(name)) tags.set(name,id);
  }
  const byCommit=new Map();
  for (const [name,id] of tags) byCommit.set(id,name);
  // Follow main's history, independent of tag spelling, timestamps or package version.
  const target=git('rev-list','--first-parent',before+'..'+main).split('\n').find(id=>byCommit.has(id));
  if (!target) return null;
  requireCondition(git('merge-base',before,target)===before,'Release is not a fast-forward');
  const tag=byCommit.get(target);
  const ref='refs/tags/'+tag;
  git('fetch','--no-tags','origin',ref+':'+ref);
  requireCondition(git('rev-parse',ref+'^{commit}')===target,'Remote tag changed during update');
  return {tag,target};
}
function update(apply,quiet) {
  if (standalone) {
    const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
    requireCondition(pkg.name==='smarttech-site','Expected the SmartTech application root');
  }
  requireCondition(git('rev-parse','--show-prefix')==='', 'Run from the application Git root');
  requireCondition(git('branch','--show-current')==='main','Expected branch main');
  const before=git('rev-parse','HEAD');
  requireCondition(!git('status','--porcelain','--untracked-files=no'),'Local edits detected. Review git status.');
  requireCondition(!fs.lstatSync(tmp,{throwIfNoEntry:false})?.isSymbolicLink(),'Invalid Passenger tmp directory');
  if (quiet && isCronPaused()) return;
  if (quiet && isPanelLockActive()) return;
  if (apply && fs.existsSync(pending)) {
    requireCondition(fs.lstatSync(pending).isFile(),'Invalid pending restart marker');
    // A previous cron run may have stopped between fast-forward and restart.
    if (fs.readFileSync(pending,'utf8')===before) {
      requestRestart();
      return console.log('Recovered pending Passenger restart.');
    }
    fs.unlinkSync(pending);
  }
  const release=nextRelease(before);
  if (!release) {
    if (!quiet) console.log('No newer tagged commit on origin/main.');
    return;
  }
  const {tag,target}=release;
  const read=(ref,file)=>JSON.parse(git('show',ref+':'+file));
  const pkg=read(target,'package.json');
  const current=read(before,'package.json');
  requireCondition(!git('diff','--name-only',before,target,'--','sql/mysql'),'Review database migrations manually');
  const deps=p=>[p.dependencies,p.devDependencies,p.optionalDependencies,p.peerDependencies,p.overrides,p.engines];
  requireCondition(JSON.stringify(deps(current))===JSON.stringify(deps(pkg)) &&
    !git('diff','--name-only',before,target,'--','vendor') &&
    compatible(read(before,'package-lock.json'),read(target,'package-lock.json')),
    'Dependency changes require a staged installation');
  requireCondition(!git('ls-tree','-r','--name-only',target,'--','.env','.env.local','node_modules','admin/data','tmp'),
    'Refusing a release that includes private runtime paths');
  console.log('Available '+tag+' at '+target.slice(0,12)+' from '+before.slice(0,12));
  if (!apply) return;
  requireCondition(git('rev-parse','HEAD')===before && git('branch','--show-current')==='main' &&
    !git('status','--porcelain','--untracked-files=no'),'Checkout changed');
  fs.mkdirSync(tmp,{recursive:true});
  fs.writeFileSync(pending,target,{flag:'wx'});
  git('merge','--ff-only','--no-overwrite-ignore',target);
  requestRestart();
  console.log('Updated to '+tag+'. Passenger restart requested.');
}
if (require.main===module) {
  const cron=process.argv[2]==='--cron';
  try { update(cron || process.argv[2]==='--apply',cron); }
  catch (err) {
    console.error(err.safe ? err.message : 'Update stopped. Check Git access, working tree and restart permissions.');
    process.exitCode=1;
  }
}
module.exports={compatible};
