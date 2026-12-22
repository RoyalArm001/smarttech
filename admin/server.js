'use strict';
const app = require('../lib/staff-app')(process.env.STAFF_ORIGIN, process.env.SESSION_SECRET);
module.exports = app.listen(typeof PhusionPassenger !== 'undefined' ? 'passenger' : Number(process.env.PORT || 3001));
