'use strict';
const assert = require('assert');
const { buildBaseline } = require('./baselines');
const row = (day, units = 100) => ({ line: 'B13', from: new Date(day * 86400000).toISOString(), to: new Date((day + 1) * 86400000).toISOString(),
  coverage: { segmentCount: 1, missingSeconds: 0, overlapSeconds: 0, unitsComplete: true },
  metrics: { recordedUnits: units, runningMinutes: 60, stoppedMinutes: 0, runningUnitsPerMinute: units / 60 } });
const current = row(10, 150);
const refs = [row(7, 80), row(8, 100), row(9, 120)];
let b = buildBaseline(current, refs);
assert.equal(b.metrics.recordedUnits.median, 100);
assert.equal(b.metrics.recordedUnits.percentChange, 50);
assert.equal(b.metrics.stoppedMinutes.percentChange, null);
assert.equal(buildBaseline(current, refs.slice(1)).metrics.recordedUnits.median, null);
assert.equal(buildBaseline(current, [...refs, refs[0], row(11), { ...row(6), line: 'B12' }]).metrics.recordedUnits.samples, 3);
const incomplete = { ...refs[0], coverage: { ...refs[0].coverage, unitsComplete: false } };
b = buildBaseline(current, [incomplete, ...refs.slice(1)]);
assert.equal(b.metrics.recordedUnits.median, null);
assert.equal(b.metrics.runningMinutes.median, 60);
const missing = { ...refs[0], coverage: { ...refs[0].coverage, missingSeconds: 10 } };
assert.equal(buildBaseline(current, [missing, ...refs.slice(1)]).metrics.runningMinutes.median, null);
const badCurrent = { ...current, coverage: { ...current.coverage, overlapSeconds: 1 } };
assert.equal(buildBaseline(badCurrent, refs).metrics.recordedUnits.delta, null);
console.log('historical baseline tests passed');
