'use strict';
const assert = require('assert');
const { summarizeSegments } = require('./summary');
const at = seconds => new Date(seconds * 1000);
const segments = [
  { start: at(0), end: at(30), state: 'RUNNING', units: 12 },
  { start: at(30), end: at(60), state: 'STOPPED', units: 0 },
];
let result = summarizeSegments(segments, at(0), at(60));
assert.equal(result.states.RUNNING.units, 12);
assert.equal(result.coveredSeconds, 60);
assert.equal(result.unitsComplete, true);
result = summarizeSegments(segments, at(10), at(70));
assert.equal(result.missingSeconds, 10);
assert.equal(result.partialUnits, true);
assert.equal(result.unitsComplete, false);
result = summarizeSegments([segments[0], segments[0]], at(0), at(30));
assert.equal(result.overlapSeconds, 30);
assert.equal(result.unitsComplete, false);
assert.throws(() => summarizeSegments([], at(1), at(0)), /Invalid interval/);
