'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const {compatible}=require('./update-release.cjs');

test('dependency changes require intervention',()=>{
  const lock=require('../package-lock.json');
  const updated=structuredClone(lock);
  updated.version=updated.packages[''].version='1.2.0';
  assert.ok(compatible(lock,updated));
  updated.packages[''].dependencies.mysql2='changed';
  assert.ok(!compatible(lock,updated));
});

test('preview and apply a stable tag, preserving private settings',t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'smarttech-release-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const remote=path.join(temp,'source'), app=path.join(temp,'app');
  fs.mkdirSync(remote);
  const git=(cwd,...args)=>execFileSync('git',args,{cwd,stdio:'pipe',encoding:'utf8'}).trim();
  const source=(...args)=>git(remote,...args);
  source('init','-b','main');
  source('config','user.email','fixture@example.test');
  source('config','user.name','Fixture');
  fs.mkdirSync(path.join(remote,'scripts'));
  fs.copyFileSync(require.resolve('./update-release.cjs'),path.join(remote,'scripts/update-release.cjs'));
  const version=v=>{
    fs.writeFileSync(path.join(remote,'package.json'),JSON.stringify({version:v}));
    fs.writeFileSync(path.join(remote,'package-lock.json'),JSON.stringify({version:v,packages:{'':{version:v}}}));
    source('add','.');
    source('commit','-m',v);
  };
  version('1.0.0');
  git(temp,'clone',remote,app);
  fs.writeFileSync(path.join(app,'.env'),'fixture');
  version('1.1.0');
  source('tag','-a','v1.1.0','-m','release');
  version('1.2.0');
  source('tag','v1.2.0-beta');
  const run=(...args)=>execFileSync(process.execPath,['scripts/update-release.cjs',...args],{cwd:app,stdio:'pipe',encoding:'utf8'});
  assert.match(run(),/Available v1.1.0/);
  assert.equal(git(app,'log','-1','--format=%s'),'1.0.0');
  assert.match(run('--apply'),/Updated to v1.1.0/);
  assert.ok(fs.existsSync(path.join(app,'tmp/restart.txt')));
  assert.equal(fs.readFileSync(path.join(app,'.env'),'utf8'),'fixture');
  assert.match(run('--apply'),/Current release/);
  source('tag','v1.2.0');
  fs.appendFileSync(path.join(app,'package.json'),' ');
  assert.throws(()=>run('--apply'),err=>err.stderr.includes('Local edits'));
});
