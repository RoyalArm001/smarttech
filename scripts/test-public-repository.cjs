'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

test('Empty Git repo serves UI shell cleanly and resolves content + media-map assets from MySQL', async t => {
  assert.ok(!fs.existsSync(path.join(root, '.env')) && !fs.existsSync(path.join(root, '.env.local')));
  for (const removed of ['content/public-site.json', 'content/public-assets.json', 'lib/bundled-content.js', 'lib/project-catalog.json', 'img/projects', 'img/services']) {
    assert.ok(!fs.existsSync(path.join(root, removed)), removed + ' must be removed from repo');
  }
  for (const required of ['img/smart-tech.png', 'img/icons/smarttech-favicon-32.png', 'lib/media-map.json']) {
    assert.ok(fs.existsSync(path.join(root, required)), required + ' missing');
  }
  const mediaMap = require('../lib/media-map.json');
  const fireMapped = mediaMap['/img/services/fire-security.jpg'];
  assert.match(fireMapped || '', /^\/media\/[a-f0-9-]{36}\.webp$/);

  const store = require('../lib/mysql-store');
  const seed = store.seed();
  seed.company.name = 'Smart Tech';
  seed.company.heroImages = [fireMapped];
  seed.contacts.phones = [{ number: '+37477424643', label: 'Office' }];
  seed.locales = {
    hy: { nav: { services: 'Ծառայություններ', projects: 'Նախագծեր', contact: 'Կապ', request: 'Հայտ' }, hero: { title: 'Smart Tech', kicker: 'Համակարգեր', lead: 'Տեսահսկում և անվտանգություն' }, servicesPage: {}, common: { learnMore: 'Մանրամասն' } },
    en: { nav: { services: 'Services', projects: 'Projects', contact: 'Contact', request: 'Request' }, hero: { title: 'Smart Tech', kicker: 'Systems', lead: 'Security and engineering' }, servicesPage: {}, common: { learnMore: 'Learn more' } },
    ru: { nav: { services: 'Услуги', projects: 'Проекты', contact: 'Контакты', request: 'Заявка' }, hero: { title: 'Smart Tech', kicker: 'Системы', lead: 'Системы безопасности' }, servicesPage: {}, common: { learnMore: 'Подробнее' } }
  };
  seed.projects = [{ id: 'reset-wellness-club', title: 'Reset Wellness Club', status: 'current', works: ['CCTV'], images: [fireMapped], translations: { en: { title: 'Reset Wellness Club', works: ['CCTV'] } } }];
  seed.services = [{ id: 'video-surveillance', title: 'Տեսահսկում', lead: 'IP CCTV', tags: ['CCTV'], image: fireMapped }];

  const sampleWebp = Buffer.from('RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x000\x01\x00\x9d\x01*\x01\x00\x01\x00\x02\x00', 'binary');
  const fireId = fireMapped.slice(7, 43);
  const docs = Object.entries(seed).map(([name, body]) => ({ name, body: JSON.stringify(body), revision: 1 }));
  const fakeDb = {
    async query(sql) {
      if (sql.startsWith('SELECT name,body,revision FROM st_documents')) return [docs];
      if (sql.includes('FROM st_members')) return [[]];
      return [[]];
    },
    async execute(sql, params) {
      if (sql.startsWith('SELECT image FROM st_media WHERE id=')) {
        return [params[0] === fireId ? [{ image: sampleWebp }] : []];
      }
      return [[]];
    }
  };
  t.mock.method(store, 'db', () => fakeDb);

  process.env.DB_NAME = 'fixture';
  process.env.DB_USER = 'fixture';
  process.env.DB_PASSWORD = 'fixture';
  process.env.PUBLIC_CONTENT_SOURCE = 'mysql';
  process.env.SESSION_SECRET = require('node:crypto').randomBytes(32).toString('hex');

  const server = require('../server').start(0);
  if (!server.listening) await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const status = await (await fetch(base + '/api/status')).json();
    assert.equal(status.database, 'mysql');
    assert.equal(status.contentSource, 'mysql');

    const content = await (await fetch(base + '/api/content?refresh=1')).json();
    assert.equal(content.source, 'mysql');
    assert.equal(content.collections.projects.length, 1);

    const album = await (await fetch(base + '/api/album')).json();
    assert.equal(album.photos.length, 1);

    const mappedRes = await fetch(base + '/img/services/fire-security.jpg', { redirect: 'manual' });
    assert.equal(mappedRes.status, 200);
    assert.equal(mappedRes.headers.get('content-type'), 'image/webp');
    assert.deepEqual(Buffer.from(await mappedRes.arrayBuffer()), sampleWebp);

    const directMedia = await fetch(base + fireMapped, { redirect: 'manual' });
    assert.equal(directMedia.status, 200);
    assert.deepEqual(Buffer.from(await directMedia.arrayBuffer()), sampleWebp);

    const ssrHtml = await (await fetch(base + '/')).text();
    assert.ok(ssrHtml.includes('id="cms-ssr-data"'));
    assert.ok(ssrHtml.includes('Տեսահսկում և անվտանգություն'));

    const projectSsr = await fetch(base + '/project/reset-wellness-club?lang=en');
    assert.equal(projectSsr.status, 200);
    const projectHtml = await projectSsr.text();
    assert.ok(projectHtml.includes('Reset Wellness Club'));
    assert.ok(projectHtml.includes('rel="canonical"'));
    assert.ok(projectHtml.includes('id="cms-ssr-data"'));
    assert.ok(!projectHtml.includes('/_vercel/'));
  } finally {
    server.closeAllConnections();
    await new Promise(r => server.close(r));
  }
});
