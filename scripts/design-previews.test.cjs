'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const register = require('../lib/design-previews');
const { seed } = require('../lib/mysql-store');

async function fixture(t, read) {
  const app = express();
  register(app, read);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  return (route, options) => fetch('http://127.0.0.1:' + server.address().port + route, options);
}

test('both previews read each publication without exposing the rest of the payload', async (t) => {
  const collections = seed();
  collections.team = [{ name: 'Unrelated content' }];
  const get = await fixture(t, async () => ({ source: 'mysql', collections }));
  for (const path of ['/', '/new3', '/admin', '/sysadmin']) assert.equal((await get(path)).status, 404);
  assert.equal((await get('/new1', { method: 'POST' })).status, 404);
  for (const route of ['/new1', '/new2']) {
    for (const lang of ['hy', 'ru', 'en']) {
      const response = await get(route + '?lang=' + lang);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.match(response.headers.get('x-robots-tag'), /noindex/);
      assert.equal(response.headers.get('content-language'), lang);
      const html = await response.text();
      assert.ok(html.includes('<html lang="' + lang + '">'));
      assert.ok(html.includes('href="' + (route === '/new1' ? '/new2' : '/new1') + '?lang=' + lang + '"'));
      assert.doesNotMatch(html, /Unrelated content|sysadmin|\/admin/);
    }
  }
  collections.projectSettings.featuredProjectId = 'dalan';
  const project = collections.projects.find((p) => p.id === 'dalan');
  project.title = 'Published project';
  project.images = ['/media/11111111-1111-1111-1111-111111111111.webp'];
  collections.services.find((s) => s.id === 'networks').title = 'Published service';
  collections.contacts.phones = [{ number: '+37400000000' }];
  const first = await (await get('/new1')).text();
  const second = await (await get('/new2')).text();
  assert.match(first, /hero-image on" src="\/media\/11111111-/);
  assert.match(first, /Published project/);
  assert.match(second, /Published service/);
  for (const page of [first, second]) assert.match(page, /tel:\+37400000000/);
});

test('published text is escaped, media paths are restricted and missing items are omitted', async (t) => {
  const collections = seed();
  collections.company.name = 'A & B <script>bad()</script>';
  collections.contacts.email = 'test" onload="bad()';
  collections.projects = [
    {
      id: 'bad',
      status: 'current',
      title: 'Bad image',
      images: ['//untrusted.test/image.webp', '/img/../private.png', 'javascript:bad()'],
    },
  ];
  collections.technologyPartners = [];
  collections.services = collections.services.filter((s) => s.id === 'fire-security');
  collections.services[0].lead = '"><img src=x onerror=bad()>';
  const get = await fixture(t, async () => ({ source: 'mysql', collections }));
  const first = await (await get('/new1?lang=unknown')).text();
  const second = await (await get('/new2')).text();
  assert.match(first, /<html lang="hy">/);
  assert.doesNotMatch(first, /id="next"|hero-image|Bad image/);
  assert.match(second, /hotspot h1 active/);
  assert.doesNotMatch(second, /hotspot h0|partnerband/);
  for (const html of [first, second]) {
    assert.match(html, /A &amp; B &lt;script&gt;/);
    assert.doesNotMatch(html, /javascript:|untrusted\.test| onload="|<img src=x|<script>bad/);
  }
});

test('unavailable MySQL never falls back to stale data or emits error details', async (t) => {
  for (const read of [
    async () => {
      throw Error('internal detail');
    },
    async () => ({ source: 'repository', collections: {} }),
  ]) {
    const get = await fixture(t, read);
    for (const path of ['/new1', '/new2']) {
      const response = await get(path + '?lang=en');
      assert.equal(response.status, 503);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(await response.text(), 'Content is temporarily unavailable.');
    }
  }
});
