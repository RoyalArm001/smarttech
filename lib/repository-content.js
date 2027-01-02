'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const snapshotPath=path.join(root,'content','public-site.json');
const manifestPath=path.join(root,'content','public-assets.json');
const snapshot=fs.existsSync(snapshotPath)?require(snapshotPath):null;
const manifest=fs.existsSync(manifestPath)?require(manifestPath):{assets:[],missing:[]};
const assets=new Map((manifest.assets||[]).map(item=>[item.url,item.local]));
for(const item of manifest.missing||[])if(item.fallback)assets.set(item.url,item.fallback);
function localAsset(value){
 if(typeof value!=='string')return value;
 const local=assets.get(value);
 return local&&fs.existsSync(path.join(root,local))?local:value;
}
function localize(value){
 if(typeof value==='string')return localAsset(value);
 if(Array.isArray(value))return value.map(localize);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,localize(v)]));
 return value;
}
function payload(){
 if(snapshot)return structuredClone(snapshot);
 return {version:1,source:'empty',updatedAt:null,collections:require('./mysql-store').seed()};
}
function album(data=snapshot){
 if(!data||!data.collections||!Array.isArray(data.collections.projects))return {source:'empty',photos:[]};
 const photos=[];const seen=new Set();
 for(const project of data.collections.projects){for(const [index,image] of (project.images||[]).entries()){
  if(seen.has(image))continue;seen.add(image);
  photos.push({id:project.id+'-'+index,projectId:project.id,image,title:project.title,caption:(project.works||[]).join(' · '),section:project.status || 'projects'});
 }}
 return {source:'repository',photos};
}
module.exports={payload,album,localAsset,localize};
