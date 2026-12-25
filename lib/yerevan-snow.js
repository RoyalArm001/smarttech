'use strict';
const endpoint = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=40.1772&lon=44.5035';
const minute = 60000;
const interval = 15 * minute;
function holiday(now) {
  const month = new Date(now + 4 * 3600000).getUTCMonth(); // Yerevan UTC+4
  return month === 11 || month === 0;
}
function createSnowCheck(request = globalThis.fetch, clock = Date.now) {
  let pending, series = [], expires = 0;
  async function refresh(now) {
    expires = now + interval;
    series = [];
    try {
      const response = await request(endpoint, {
        headers: { 'User-Agent': 'SmartTechWeather/1.0 https://smarttechllc.am/' },
        signal: AbortSignal.timeout(4500)
      });
      if (!response.ok) return;
      expires = Math.max(expires, Date.parse(response.headers.get('expires')) || 0);
      const data = await response.json();
      if (Array.isArray(data?.properties?.timeseries)) series = data.properties.timeseries;
    } catch { /* No animation while the forecast is unavailable. */ }
  }
  return async function check() {
    const now = clock();
    if (!holiday(now)) return false;
    if (now >= expires && !pending) pending = refresh(now).finally(() => { pending = null; });
    if (pending) await pending;
    const hour = series.find(row => {
      const age = now - Date.parse(row?.time);
      return age >= 0 && age < 3600000;
    });
    const celsius = hour?.data?.instant?.details?.air_temperature;
    return Number.isFinite(celsius) && celsius >= -60 && celsius < 5;
  };
}
module.exports = { createSnowCheck, holiday };
