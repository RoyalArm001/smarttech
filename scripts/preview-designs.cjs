'use strict';
// Local comparison uses only the public production API. No .env or database login.
const express = require('express');
const path = require('node:path');
const { Readable } = require('node:stream');
const site = 'https://smarttechllc.am';
const app = express();
app.disable('x-powered-by');
app.get('/img/icons/smarttech-favicon-32.png', (req, res) =>
  res.sendFile(path.resolve(__dirname, '../img/icons/smarttech-favicon-32.png')),
);
app.use('/src/previews', express.static(path.resolve(__dirname, '../src/previews'), { index: false }));
const get = (pathname) => fetch(site + pathname, { redirect: 'error', signal: AbortSignal.timeout(12000) });
require('../lib/design-previews')(
  app,
  async () => {
    const response = await get('/api/content');
    if (!response.ok) throw Error('Content unavailable');
    return response.json();
  },
  { site },
);

// Production restricts /media to same-site requests. Relay only its WebP media IDs.
app.get('/media/:id', async (req, res) => {
  if (!/^[a-f0-9-]{36}\.webp$/.test(req.params.id)) return res.sendStatus(404);
  try {
    const response = await get('/media/' + req.params.id);
    if (!response.ok || response.headers.get('content-type') !== 'image/webp') return res.sendStatus(404);
    res.type('image/webp').set('Cache-Control', 'private, max-age=3600');
    Readable.fromWeb(response.body)
      .on('error', () => res.destroy())
      .pipe(res);
  } catch {
    res.sendStatus(502);
  }
});
app.get('/', (req, res) => res.redirect('/new1'));
app.listen(4173, '127.0.0.1', () => {
  console.log('http://127.0.0.1:4173/new1\nhttp://127.0.0.1:4173/new2');
});
