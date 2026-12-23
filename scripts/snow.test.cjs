'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createSnowCheck,holiday} = require('../lib/yerevan-snow');
const hour = Date.parse('2026-12-24T12:00:00Z');
function forecast(value, time = hour) {
  const sample = {time:new Date(time).toISOString(),data:{instant:{details:{air_temperature:value}}}};
  return {ok:true,headers:new Headers(),json:async()=>({properties:{timeseries:[sample]}})};
}
test('Yerevan December and January, including local midnight',()=>{
  assert.equal(holiday(Date.parse('2026-11-30T19:59Z')),false);
  assert.equal(holiday(Date.parse('2026-11-30T20:00Z')),true);
  assert.equal(holiday(Date.parse('2027-01-31T19:59Z')),true);
  assert.equal(holiday(Date.parse('2027-01-31T20:00Z')),false);
});
test('warm, missing and expired forecasts suppress snow',async()=>{
  for (const [value,result] of [[-8,true],[4.9,true],[5,false],[11,false],[null,false]]) {
    assert.equal(await createSnowCheck(async()=>forecast(value),()=>hour)(),result);
  }
  assert.equal(await createSnowCheck(async()=>forecast(-3,hour-3600000),()=>hour)(),false);
});
test('coalesces requests and removes snow on refresh failure',async()=>{
  let now=hour,calls=0;
  const check=createSnowCheck(async()=>{
    if (++calls>1) throw Error('offline');
    return forecast(-1);
  },()=>now);
  assert.deepEqual(await Promise.all([check(),check(),check()]),[true,true,true]);
  assert.equal(calls,1);
  now+=900000;
  assert.equal(await check(),false);
  assert.equal(calls,2);
});
