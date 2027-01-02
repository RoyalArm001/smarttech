const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const seo = require('./seo-config');
const root = path.resolve(__dirname, '..');
const languages = ['hy', 'en', 'ru'];
const publicSitePath = path.join(root, 'content', 'public-site.json');
const catalog = fs.existsSync(publicSitePath) ? (require(publicSitePath).collections?.projects || []) : [];
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,119}$/.test(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const language = value => languages.includes(value) ? value : 'hy';
const projectUrl = (id, lang = 'hy') => seo.siteUrl + '/project/' + encodeURIComponent(id) + (language(lang) === 'hy' ? '' : '?lang=' + lang);
const publicFields = ['id','title','works','images','systemImages','translations','status','stage','phase','progress','updated_at','order'];
const publicProject = project => Object.fromEntries(publicFields.filter(key => project[key] !== undefined).map(key => [key, project[key]]));
function imageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try { const url = new URL(value, seo.siteUrl); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch { return ''; }
}
function metadata(project, lang = 'hy') {
  lang = language(lang);
  const translated = project.translations?.[lang] || {};
  const title = translated.title || project.title;
  const works = Array.isArray(translated.works) && translated.works.length ? translated.works : project.works || [];
  const suffix = {hy:'նախագիծ',en:'project',ru:'проект'}[lang];
  const description = (title + ' — Smart Tech. ' + works.join(' · ')).slice(0, 190);
  const url = projectUrl(project.id, lang);
  return {path:new URL(url).pathname + new URL(url).search, title:title + ' | Smart Tech ' + suffix, pageName:title,
    description, language:lang, robots:'index, follow', schemaType:'WebPage', project:true,
    ogImage:imageUrl(project.images?.[0]) || seo.siteUrl+'/img/smart-tech.png', imageAlt:title,
    modified:validDate(project.updated_at), alternates:languages.map(code => ({language:code,url:projectUrl(project.id,code)})),
    extraGraph:[{'@type':'CreativeWork','@id':url+'#project',name:title,url,description,inLanguage:lang,
      creator:{'@id':seo.siteUrl+'/#organization'},image:(project.images||[]).map(imageUrl).filter(Boolean),
      keywords:works,dateModified:validDate(project.updated_at)}]};
}
function validDate(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined; }
const scripts = [
  'src/core/namespace.js',
  'src/core/utils.js',
  'src/content/company/index.js',
  'src/content/navigation/index.js',
  'src/content/contacts/index.js',
  'src/content/locales/index.js',
  'src/content/services/index.js',
  'src/core/i18n.js',
  'src/core/cms-merge.js',
  'src/sections/header/index.js',
  'src/sections/detail/index.js',
  'src/sections/footer/index.js',
  'src/sections/conversion/index.js'
].map(file => new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file}));

function renderParts(project, lang, collections) {
  const fakeWindow = {
    location: { protocol: 'https:', hostname: 'smarttechllc.am', origin: seo.siteUrl, pathname: '/project/' + encodeURIComponent(project.id), search: '?lang=' + lang, hash: '' },
    localStorage: { getItem: () => lang, setItem() {} }
  };
  fakeWindow.window = fakeWindow;
  const context = vm.createContext({ window: fakeWindow, URL, URLSearchParams, console: { log() {}, warn() {}, error() {} } });
  for (const script of scripts) script.runInContext(context);
  const site = fakeWindow.SmartTech;
  if (site.i18n && typeof site.i18n.setLanguage === 'function') site.i18n.setLanguage(lang);
  if (collections && site.cms && typeof site.cms.apply === 'function') {
    try { site.cms.apply({ source: 'mysql', collections }); } catch {}
  }
  site.content.projects = [project];
  const detail = site.sections.projectDetail(project.id);
  const leadForm = typeof site.sections.quickLeadForm === 'function'
    ? '<section class="section"><div class="container">' + site.sections.quickLeadForm({ id: 'quick-lead-project-' + project.id, source: 'project-' + project.id, prefillDetails: 'Project: ' + project.title }) + '</div></section>'
    : '';
  const main = (detail + leadForm).replace(/class="([^"]*)"/g, (_, names) => 'class="' + names.replace(/\breveal\b/g, 'reveal is-visible') + '"');
  return {
    header: site.sections.header ? site.sections.header() : '',
    main,
    footer: site.sections.footer ? site.sections.footer() : '',
    messengers: site.sections.floatingMessengers ? site.sections.floatingMessengers() : ''
  };
}

function render(project, lang, collections) {
  lang = language(lang);
  const safe = publicProject(project);
  const parts = renderParts(safe, lang, collections);
  let html = seo.applySeo(fs.readFileSync(path.join(root,'lib/page-templates/project.html'),'utf8'),metadata(safe,lang),lang);
  html = html.replace(/(href|src)=(["'])\.\.\//g,'$1=$2/');
  html = html.replace('<header id="site-header" class="site-header"></header>', '<header id="site-header" class="site-header">' + parts.header + '</header>');
  html = html.replace('<main id="site-main"></main>','<main id="site-main">'+parts.main+'</main>');
  html = html.replace('<footer id="site-footer"></footer>', '<footer id="site-footer">' + parts.footer + '</footer>' + parts.messengers);
  const ssrTag = collections
    ? '<script type="application/json" id="cms-ssr-data">' + JSON.stringify({ source: 'mysql', collections }).replace(/</g, '\\u003c') + '</script>\n'
    : '';
  return html.replace('</head>', ssrTag + '<script type="application/json" id="project-seo-data">'+JSON.stringify(safe).replace(/</g,'\\u003c')+'</script>\n</head>');
}
function directory(html, projects = catalog) {
  const cards = projects.filter(p=>validId(p.id)).map(p=>'<a class="project-card" href="/project/'+escape(p.id)+'">'+(p.images?.[0]?'<img src="'+escape(imageUrl(p.images[0]))+'" alt="'+escape(p.title)+'" loading="lazy">':'')+'<h2>'+escape(p.title)+'</h2><p>'+escape((p.works||[]).join(' · '))+'</p></a>').join('');
  return html.replace('<main id="site-main"></main>','<main id="site-main"><section class="section"><div class="container"><h1>Smart Tech — Նախագծեր</h1><div class="projects-grid">'+cards+'</div></div></section></main>');
}
function sitemapEntries(projects = catalog) {
  return projects.filter(p=>validId(p.id)).flatMap(p=>languages.map(lang=>{
    const modified = validDate(p.updated_at);
    return '  <url><loc>'+escape(projectUrl(p.id,lang))+'</loc>'+(modified?'<lastmod>'+modified+'</lastmod>':'')+
      languages.map(code=>'<xhtml:link rel="alternate" hreflang="'+code+'" href="'+escape(projectUrl(p.id,code))+'"/>').join('')+
      (p.images||[]).map(imageUrl).filter(Boolean).map(url=>'<image:image><image:loc>'+escape(url)+'</image:loc></image:image>').join('')+'</url>';
  })).join('\n');
}
function sitemap(projects = catalog) { return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+sitemapEntries(projects)+'\n</urlset>\n'; }
module.exports = {catalog,validId,publicProject,projectUrl,metadata,render,directory,sitemap,sitemapEntries};
