'use strict';
// cPanel cron runs this from a Git checkout, never from an HTTP endpoint.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const git=(...args)=>execFileSync('git',args,{
  cwd:root, encoding:'utf8', timeout:90000, env:{...process.env,GIT_TERMINAL_PROMPT:'0'},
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
function update(apply) {
  requireCondition(git('branch','--show-current')==='main','Expected branch main');
  const before=git('rev-parse','HEAD');
  git('fetch','--no-tags','origin','refs/heads/main:refs/remotes/origin/main','refs/tags/v*:refs/tags/v*');
  const tags=git('tag','--merged','origin/main','--sort=-version:refname','--list','v*').split('\n');
  const tag=tags.find(t=>/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(t));
  requireCondition(tag,'No stable version on origin/main');
  const target=git('rev-parse','refs/tags/'+tag+'^{commit}');
  requireCondition(git('ls-remote','origin','refs/tags/'+tag,'refs/tags/'+tag+'^{}')
    .split('\n').some(row=>row.split('\t')[0]===target),'Remote tag mismatch');
  if (target===before) return console.log('Current release '+tag);
  requireCondition(git('merge-base',before,target)===before,'Release is not a fast-forward');
  const read=(ref,file)=>JSON.parse(git('show',ref+':'+file));
  const pkg=read(target,'package.json');
  requireCondition(tag==='v'+pkg.version,'Version mismatch');
  requireCondition(!git('status','--porcelain','--untracked-files=no'),'Local edits detected. Review git status.');
  requireCondition(!git('diff','--name-only',before,target,'--','sql/mysql'),'Review database migrations manually');
  requireCondition(compatible(read(before,'package-lock.json'),read(target,'package-lock.json')),
    'Dependency changes require a staged installation');
  requireCondition(!git('ls-tree','-r','--name-only',target,'--','.env','.env.local','node_modules','admin/data'),
    'Refusing a release that includes private runtime paths');
  console.log('Available '+tag+' from '+before.slice(0,12));
  if (!apply) return;
  requireCondition(git('rev-parse','HEAD')===before,'Checkout changed');
  git('merge','--ff-only','--no-overwrite-ignore',target);
  const tmp=path.join(root,'tmp');
  fs.mkdirSync(tmp,{recursive:true});
  fs.closeSync(fs.openSync(path.join(tmp,'restart.txt'),'w'));
  console.log('Updated to '+tag+'. Passenger restart requested.');
}
if (require.main===module) {
  try { update(process.argv[2]==='--apply'); }
  catch (err) {
    console.error(err.safe ? err.message : 'Update stopped. Check Git access, working tree and restart permissions.');
    process.exitCode=1;
  }
}
module.exports={compatible};
