'use strict';
const envFile = require('node:path').resolve(__dirname,'../.env');
if (require('node:fs').existsSync(envFile)) process.loadEnvFile(envFile);
const app = require('../lib/staff-app')(process.env.STAFF_ORIGIN || 'https://sysadmin.smarttechllc.am', process.env.SESSION_SECRET);
module.exports = app.listen(typeof PhusionPassenger !== 'undefined' ? 'passenger' : Number(process.env.PORT || 3001));
