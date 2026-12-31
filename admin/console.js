'use strict';
const el = id => document.getElementById(id);
const base = document.body.dataset.staffBase || '';
function checkSession(response) {
  if (response.status===401) location.replace(base || '/login');
}
let session, revision, offset = 0;
async function api(path,method='GET',data) {
  const response = await fetch(base+'/'+path,{
    method, headers:{'Content-Type':'application/json','X-CSRF-Token':session?.csrf || ''},
    body:JSON.stringify(data)
  });
  checkSession(response);
  if (!response.ok) throw Error(response.status === 409 ? 'Տվյալները փոխվել են։ Պահեք ձեր պատճենը և վերաբացեք բաժինը։' : 'Սխալ '+response.status);
  if (method==='PUT' && path.startsWith('documents/')) {
    // Public tabs also poll when browser storage is unavailable.
    try { localStorage.setItem('smarttech.cms.updated',String(Date.now())); } catch {}
  }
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
    button.textContent=(member.username || member.id)+(member.blocked?' · Ապաարգելափակել':' · Արգելափակել');
    bind(button,async()=>{
      await api('members/'+member.id,'PUT',{blocked:!member.blocked});
      await staff();
    });
    el('members').append(button);
  }
  el('accounts').textContent=JSON.stringify(await api('staff'),null,2); }
async function start() {
  session=await api('session');

  el('workspace').hidden=false;
  if (session.role!=='support') {
    el('editor').hidden=false;
    el('collection').replaceChildren(...session.names.map(k=>new Option(k,k)));
  }
  if (session.role==='owner') { el('staff').hidden=false; await staff(); }
  if (session.role!=='editor') { el('inbox').hidden=false; await inbox(); }
}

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
let uploaded='';
el('photo').onchange=()=>{ uploaded=''; el('url').textContent=''; };
bind(el('upload'),async()=>{
  const file=el('photo').files[0];
  if (!file) return;
  const result=await fetch(base+'/media',{method:'POST',headers:{'X-CSRF-Token':session.csrf},body:file});
  checkSession(result);
  if (!result.ok) throw Error('Նկարը չի վերբեռնվել։');
  uploaded=(await result.json()).url;
  el('url').textContent=uploaded;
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
const languages = {hy:'Հայերեն',ru:'Русский',en:'English'};
for (const [lang,title] of Object.entries(languages)) {
  const group=document.createElement('fieldset');
  const legend=document.createElement('legend');
  legend.textContent=title;
  group.append(legend);
  for (const [field,label] of Object.entries({title:'Վերնագիր',description:'Ամփոփում',body:'Տեքստ'})) {
    const input=document.createElement(field==='body'?'textarea':'input');
    input.name=lang+'-'+field;
    input.placeholder=label;
    input.required=true;
    input.maxLength=field==='body'?30000:500;
    input.lang=lang;
    group.append(input);
  }
  el('languages').append(group);
}

async function appendDocument(name,record,form) {
  const button=form.querySelector('button');
  if (button.disabled || !confirm('Հրապարակե՞լ կայքում։')) return;
  button.disabled=true;
  try {
    const doc=await api('documents/'+name);
    if (doc.body.some(item=>record.slug ? item.slug===record.slug : item.image===record.image)) {
      throw Error('Այդ հասցեն արդեն օգտագործված է։');
    }
    doc.body.unshift(record);
    await api('documents/'+name,'PUT',doc);
    form.reset();
    el('notice').textContent=record.slug ? 'Հրապարակված է /blog/'+record.slug : 'Նկարն ավելացվել է ալբոմում։';
  } finally { button.disabled=false; }
}
bind(el('album'),async()=>{
  if (!uploaded) throw Error('Նախ վերբեռնեք նկարը։');
  const title=el('album').elements.title.value.trim();
  await appendDocument('photos',{id:crypto.randomUUID(),image:uploaded,title,caption:title,
    section:'projects',createdAt:new Date().toISOString()},el('album'));
},'submit');
bind(el('post'),async()=>{
  const fields=new FormData(el('post'));
  function read(key) {
    const value=fields.get(key).trim();
    if (!value) throw Error('Լրացրեք բոլոր դաշտերը։');
    return value;
  }
  function article(lang) {
    return {title:read(lang+'-title'),description:read(lang+'-description'),
      sections:[{heading:'',body:read(lang+'-body')}],faq:[]};
  }
  const hy=article('hy'), en=article('en'), ru=article('ru');
  const post={slug:read('slug'),titleHy:hy.title,titleEn:en.title,descriptionHy:hy.description,
    excerpt:hy.description,sections:hy.sections,faq:[],translations:{en,ru},published:new Date().toISOString().slice(0,10)};
  if (fields.has('cover')) {
    if (!uploaded) throw Error('Նախ վերբեռնեք նկարը։');
    post.cover=uploaded;
    post.ogImage='https://smarttechllc.am'+uploaded;
  }
  await appendDocument('seoArticles',post,el('post'));
},'submit');
start().catch(err=>{el('notice').textContent=err.message;});
