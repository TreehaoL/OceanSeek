const assert = require('node:assert/strict');
global.window = globalThis;
require('../earth-data.js');
require('../geo.js');
const {count, query, search, samples, observations, nemo, islands} = OSGeo;

for (const [lat, lon] of [[23.14,113.3], [51.5,-0.12], [40,-100], [0,25], [-90, 0], [0,-76], [-25,134]]) {
  assert.equal(query(lat, lon).land, true, [lat, lon].join(','));
}
for (const [lat, lon] of [[-48.9,-123.4], [0,0], [90, 0], [0,180], [20,115], [-20,70]]) {
  assert.equal(query(lat, lon).land, false, [lat, lon].join(','));
}
assert.deepEqual(query(0,180), query(0,-180));
assert.ok(query(0,0).km > 550);
assert.throws(() => query(92,0), RangeError);
for (const {lat,lon} of islands) assert.ok(query(lat,lon).km < 0.001);

console.time('Global search');
const steps = search();
console.timeEnd('Global search');
for (const [i, {lat,lon,km}] of steps.entries()) {
  const point = query(lat, lon);
  assert.ok(!point.land && km === point.km && (!i || km > steps[i-1].km));
}
const best = steps.at(-1);
assert.ok(Math.abs(best.lat + 48.8754854) < .001);
assert.ok(Math.abs(best.lon + 123.3925193) < .001);
assert.ok(Math.abs(best.km - 2688.22058) < .02);
assert.equal(Math.round(query(nemo.lat,nemo.lon).km), nemo.km);

assert.equal(observations.length, 95);
assert.deepEqual(samples.map(s => Math.round(s.km)), [594,680,1147,2531]);
assert.deepEqual(samples.map(s => s.conc), [41,9,26,13]);
assert.deepEqual(samples.map(s => s.error), [44,10,11,5]);
assert.ok(samples.every(s => !query(s.lat,s.lon).land));
assert.equal(observations.filter(s => s.km <= nemo.km).length, 4);
require('../names.js');
require('../detail.js');
assert.equal(OSDetail.find('珠江口')[0].type, '河口');
assert.equal(OSDetail.find('广州')[0].name, '广州');
assert.equal(OSDetail.find('岛').length, 10);
assert.equal(OSDetail.nearest(nemo.lat,nemo.lon), null);
assert.equal(OSDetail.nearest(22.2,113.5).name, '澳门');
assert.ok(OSDetail.nearest(22.2,113.5).km < 4.2);
assert.equal(OSDetail.find('拉乌群岛').length, 1);
const meridian = OSDetail.find('南海')[0];
assert.equal(query(meridian.lat,meridian.lon).land,false);
const path = {beginPath(){}, moveTo(){}, lineTo(){}};
const visible = OSGeo.coastPath(path, {lat:22.35,lon:113.77,r:12160,w:1100,h:510,cx:550,cy:255});
assert.ok(visible > 1500 && visible < 2500);
console.log({labels:OSDetail.count, visible});
console.log({count, best, steps: steps.length, samples: samples.length});
