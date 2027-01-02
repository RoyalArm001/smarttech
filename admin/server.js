'use strict';
require('../lib/load-env').loadEnvFile(require('node:path').resolve(__dirname,'../.env'));
const app = require('express')();
if (process.env.SMARTTECH_TRUST_PROXY) {
  const proxy = process.env.SMARTTECH_TRUST_PROXY.trim();
  app.set('trust proxy', /^\d+$/.test(proxy) ? Number(proxy) : proxy);
}
require('../lib/staff-app').mount(app, process.env.STAFF_ORIGIN || 'https://smarttechllc.am', process.env.SESSION_SECRET);
module.exports = app.listen(typeof PhusionPassenger !== 'undefined' ? 'passenger' : Number(process.env.PORT || 3001));
