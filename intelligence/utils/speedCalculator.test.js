'use strict';

const assert = require('assert');
const {
  calculateSpeedFromReadings
} = require('./speedCalculator');

function reading(time, value, key = 'CNT') {
  return {
    idTime: time,
    reads: [{ k: key, v: value }]
  };
}

const normal = calculateSpeedFromReadings({
  previousReading: reading('2026-01-01T00:00:00.000Z', 100),
  currentReading: reading('2026-01-01T00:00:20.000Z', 110),
  counterKey: 'CNT'
});
assert.deepStrictEqual(normal, {
  counterValue: 110,
  counterDelta: 10,
  secondsDelta: 20,
  speedPerMinute: 30,
  running: true,
  qualityFlags: []
});

const firstReading = calculateSpeedFromReadings({
  currentReading: reading('2026-01-01T00:00:20.000Z', 110),
  counterKey: 'CNT'
});
assert.strictEqual(firstReading.counterValue, 110);
assert.deepStrictEqual(firstReading.qualityFlags, ['MISSING_PREVIOUS']);

const reset = calculateSpeedFromReadings({
  previousReading: reading('2026-01-01T00:00:00.000Z', 900),
  currentReading: reading('2026-01-01T00:00:20.000Z', 20),
  counterKey: 'CNT'
});
assert.strictEqual(reset.counterDelta, 0);
assert.strictEqual(reset.speedPerMinute, 0);
assert.strictEqual(reset.running, false);
assert.deepStrictEqual(reset.qualityFlags, ['NEGATIVE_DELTA', 'COUNTER_RESET']);

const idle = calculateSpeedFromReadings({
  previousReading: reading('2026-01-01T00:00:00.000Z', 100),
  currentReading: reading('2026-01-01T00:00:20.000Z', 100),
  counterKey: 'CNT'
});
assert.strictEqual(idle.speedPerMinute, 0);
assert.strictEqual(idle.running, false);

const gap = calculateSpeedFromReadings({
  previousReading: reading('2026-01-01T00:00:00.000Z', 100),
  currentReading: reading('2026-01-01T00:03:00.000Z', 130),
  counterKey: 'CNT'
});
assert.ok(gap.qualityFlags.includes('DATA_GAP'));

const invalid = calculateSpeedFromReadings({
  previousReading: reading('not-a-date', 100),
  currentReading: reading('2026-01-01T00:00:20.000Z', 110),
  counterKey: 'CNT'
});
assert.strictEqual(invalid.speedPerMinute, null);
assert.ok(invalid.qualityFlags.includes('INVALID_TIMESTAMP'));

console.log('speedCalculator checks passed');
