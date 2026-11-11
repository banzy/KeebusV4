'use strict';

const assert = require('assert');
const { STATES, classifyInterval, splitBySlot } = require('./segments');

const at = (iso) => new Date(iso);
const reading = (iso, value, key = 'CN1') => ({ idTime: at(iso), reads: [{ k: key, v: value }] });
const classify = (prev, cur) => classifyInterval({ prev, cur, counterKey: 'CN1', maxGapSec: 90 });

// Moving counter inside the gap limit: running, with a sample speed.
let interval = classify(reading('2025-12-04T20:00:00Z', 100), reading('2025-12-04T20:00:20Z', 125));
assert.strictEqual(interval.state, STATES.RUNNING);
assert.strictEqual(interval.units, 25);
assert.strictEqual(interval.speed, 75);
assert.strictEqual(interval.gap, false);

// Flat counter is stopped, however long the interval.
interval = classify(reading('2025-12-04T20:00:00Z', 100), reading('2025-12-04T20:10:00Z', 100));
assert.strictEqual(interval.state, STATES.STOPPED);
assert.strictEqual(interval.gap, true);
assert.strictEqual(interval.units, 0);

// Moving counter across a gap: units exact, its own state, no sample speed.
interval = classify(reading('2025-12-04T20:00:00Z', 100), reading('2025-12-04T20:03:00Z', 400));
assert.strictEqual(interval.state, STATES.GAP);
assert.strictEqual(interval.units, 300);
assert.strictEqual(interval.speed, null);

// Very short intervals are running but give no speed sample.
interval = classify(reading('2025-12-04T20:00:00Z', 100), reading('2025-12-04T20:00:02Z', 118));
assert.strictEqual(interval.state, STATES.RUNNING);
assert.strictEqual(interval.speed, null);

// Counter going back or missing: unknown, no units.
interval = classify(reading('2025-12-04T20:00:00Z', 100), reading('2025-12-04T20:00:20Z', 5));
assert.strictEqual(interval.state, STATES.UNKNOWN);
assert.strictEqual(interval.reset, true);
assert.strictEqual(interval.units, 0);
interval = classify(reading('2025-12-04T20:00:00Z', 100), reading('2025-12-04T20:00:20Z', 120, 'CN2'));
assert.strictEqual(interval.state, STATES.UNKNOWN);
assert.strictEqual(interval.missingValue, true);

// Same or earlier time: no interval.
assert.strictEqual(classify(reading('2025-12-04T20:00:20Z', 1), reading('2025-12-04T20:00:20Z', 2)), null);
assert.strictEqual(classify(reading('2025-12-04T20:00:20Z', 1), reading('2025-12-04T20:00:10Z', 2)), null);

// Splitting at 5-minute boundaries keeps every unit and every second.
interval = classify(reading('2025-12-04T20:04:00Z', 0), reading('2025-12-04T20:11:00Z', 701));
const pieces = splitBySlot(interval, 300);
assert.deepStrictEqual(pieces.map((p) => p.slot.toISOString()), [
  '2025-12-04T20:00:00.000Z', '2025-12-04T20:05:00.000Z', '2025-12-04T20:10:00.000Z'
]);
assert.deepStrictEqual(pieces.map((p) => p.durationSec), [60, 300, 60]);
assert.strictEqual(pieces.reduce((sum, p) => sum + p.units, 0), 701);
assert.deepStrictEqual(pieces.map((p) => p.last), [false, false, true]);
assert.ok(pieces.every((p) => p.gapSec === p.durationSec));

// An interval inside one slot is one piece.
interval = classify(reading('2025-12-04T20:01:00Z', 0), reading('2025-12-04T20:01:20Z', 40));
assert.strictEqual(splitBySlot(interval, 300).length, 1);

console.log('facts segments tests passed');
