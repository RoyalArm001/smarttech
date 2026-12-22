'use strict';
const el = id => document.getElementById(id);
let session, revision, offset = 0;
async function api(path,method='GET',data) {
  const response = await fetch('/'+path,{
    method, headers:{'Content-Type':'application/json','X-CSRF-Token':session?.csrf || ''},
    body:JSON.stringify(data)
  });
  if (!response.ok) throw Error(response.status === 409 ? 'Տվյալները փոխվել են։ Պահեք ձեր պատճենը և վերաբացեք բաժինը։' : 'Սխալ '+response.status);
  return response.status===204 ? null : response.json();
}
function bind(element,task,event='click') {
  element.addEventListener(event,async e=>{
    e.preventDefault();
    el('notice').textContent='';
    try { await task(); }
    catch (err) { el('notice').textContent=err.message; }
  });
}
async function inbox() {
  const rows=await api('inbox?offset='+offset);
  el('messages').replaceChildren();
  el('prev').disabled=!offset;
  el('next').disabled=rows.length<100;
  for (const row of rows) {
    const pre=document.createElement('pre'), button=document.createElement('button');
    pre.textContent=JSON.stringify(row.body,null,2);
    button.textContent=row.handled?'Վերաբացել':'Փակել';
    bind(button,async()=>{
      await api('inbox/'+encodeURIComponent(row.id),'PUT',{handled:!row.handled});
      await inbox();
    });
    el('messages').append(pre,button);
  }
}
async function staff() {
  el('members').replaceChildren();
  for (const member of await api('members')) {
    const button=document.createElement('button');
    button.textContent=(member.username || member.id)+(member.blocked?' ? ??????????????':' ? ???????????');
    bind(button,async()=>{
      await api('members/'+member.id,'PUT',{blocked:!member.blocked});
      await staff();
    });
    el('members').append(button);
  }
  el('accounts').textContent=JSON.stringify(await api('staff'),null,2); }
async function start() {
  session=await api('session');
  el('login').hidden=true;
  el('workspace').hidden=false;
  if (session.role!=='support') {
    el('editor').hidden=false;
    el('collection').replaceChildren(...session.names.map(k=>new Option(k,k)));
  }
  if (session.role==='owner') { el('staff').hidden=false; await staff(); }
  if (session.role!=='editor') { el('inbox').hidden=false; await inbox(); }
}
bind(el('login'),async()=>{
  await api('login','POST',Object.fromEntries(new FormData(el('login'))));
  el('login').reset();
  await start();
},'submit');
bind(el('logout'),async()=>{await api('logout','POST',{}); location.reload();});
bind(el('collection'),()=>{el('publish').disabled=true;},'change');
bind(el('load'),async()=>{
  const key=el('collection').value;
  const doc=await api('documents/'+key);
  if (key!==el('collection').value) return;
  el('body').value=JSON.stringify(doc.body,null,2);
  revision=doc.revision;
  el('publish').disabled=false;
});
bind(el('upload'),async()=>{
  const file=el('photo').files[0];
  if (!file) return;
  const result=await fetch('/media',{method:'POST',headers:{'X-CSRF-Token':session.csrf},body:file});
  if (!result.ok) throw Error('??????????? ????????');
  el('url').textContent='???????? ?????? ???????????? ???????? '+(await result.json()).url;
});
bind(el('publish'),async()=>{
  if (!confirm('Հրապարակե՞լ փոփոխությունները կայքում։')) return;
  await api('documents/'+el('collection').value,'PUT',{revision,body:JSON.parse(el('body').value)});
  el('publish').disabled=true;
  el('notice').textContent='Հրապարակված է';
});
bind(el('next'),async()=>{offset+=100;await inbox();});
bind(el('prev'),async()=>{offset=Math.max(0,offset-100);await inbox();});
bind(el('access'),async()=>{
  await api('staff','PUT',Object.fromEntries(new FormData(el('access'))));
  el('access').reset();
  await staff();
},'submit');
start().catch(()=>{el('login').hidden=false;});
