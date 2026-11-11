'use strict';

const assert = require('assert');
const { createDoor } = require('./door');
const { getFactConfig } = require('./config');

const flush = async (times = 20) => {
  for (let i = 0; i < times; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

function fakeTimers() {
  return { setInterval: () => ({ unref() {} }), clearInterval: () => {} };
}

function fakeEngine({ fail = () => false } = {}) {
  const handled = [];
  return {
    handled,
    init: async () => {},
    followedCollections: () => ['kvalues_010'],
    collectionForDevice: (id) => (String(id).startsWith('11010') ? 'kvalues_010' : null),
    stats: () => ({ handled: handled.length }),
    handle: async (task) => {
      if (fail(task)) throw new Error('boom');
      handled.push(task);
      return { more: false };
    }
  };
}

async function run() {
  const config = getFactConfig({ queueMax: 3, breakerThreshold: 3, breakerCooldownMs: 1000, alertIntervalMs: 60000 });

  // Disabled: taps return at once and nothing is queued.
  const off = createDoor({ enabled: false, config, getDb: () => ({}), createEngine: () => fakeEngine(), timers: fakeTimers() });
  assert.strictEqual(off.submitOrder({ line: 'B13' }), false);
  off.notifyReading('110100005');
  assert.strictEqual(off.status().queueDepth, 0);
  assert.strictEqual(await off.start(), false);

  // Enabled: queued work runs, orders and stops before readings.
  let engine = fakeEngine();
  let door = createDoor({ enabled: true, config, getDb: () => ({}), createEngine: () => engine, timers: fakeTimers(), logger: { log() {}, warn() {}, error() {} } });
  assert.strictEqual(await door.start(), true);
  await flush();
  engine.handled.length = 0;
  door.notifyReading('110100005');
  door.submitStop({ line: 'B13', from: 1, to: 2 });
  door.notifyReading('999999999');
  await flush();
  assert.deepStrictEqual(engine.handled.map((t) => t.type), ['stop', 'collection']);

  // Bounded queue: overflow is dropped and counted, never thrown.
  engine = fakeEngine();
  door = createDoor({ enabled: true, config, getDb: () => ({}), createEngine: () => engine, timers: fakeTimers(), logger: { log() {}, warn() {}, error() {} } });
  await door.start();
  await flush();
  // Hold the pump so the queue fills.
  const realHandle = engine.handle;
  let release;
  engine.handle = () => new Promise((resolve) => { release = resolve; });
  door.submitOrder({ n: 0 });
  await flush();
  for (let i = 1; i <= 5; i += 1) door.submitOrder({ n: i });
  assert.strictEqual(door.status().queueDepth, 3);
  assert.strictEqual(door.status().dropped, 2);
  engine.handle = realHandle;
  release({ more: false });
  await flush();
  assert.strictEqual(door.status().queueDepth, 0);

  // Circuit breaker: repeated failures pause the engine, alert once, and a tap
  // still returns normally. After the cool-down one task is retried.
  let clock = 0;
  const alerts = [];
  engine = fakeEngine({ fail: () => true });
  door = createDoor({
    enabled: true, config, getDb: () => ({}), createEngine: () => engine, timers: fakeTimers(),
    alert: (message) => { alerts.push(message); }, clock: () => clock,
    logger: { log() {}, warn() {}, error() {} }
  });
  await door.start();
  await flush();
  for (let i = 0; i < 5; i += 1) door.submitOrder({ n: i });
  await flush();
  assert.strictEqual(door.status().breaker.state, 'open');
  assert.strictEqual(alerts.length, 1);
  const failedWhileOpen = door.status().failed;
  door.submitOrder({ n: 99 });
  door.notifyReading('110100005');
  await flush();
  assert.strictEqual(door.status().failed, failedWhileOpen, 'nothing runs while open');
  clock = 2000;
  engine.handle = async () => ({ more: false });
  door.tick();
  await flush();
  assert.strictEqual(door.status().breaker.state, 'closed', 'recovers after cool-down');

  // A failing engine start is reported, not thrown.
  door = createDoor({
    enabled: true, config, getDb: () => ({}), timers: fakeTimers(),
    createEngine: () => ({ init: async () => { throw new Error('index build failed'); } }),
    logger: { log() {}, warn() {}, error() {} }
  });
  assert.strictEqual(await door.start(), false);
  assert.strictEqual(door.status().lastError, 'index build failed');

  // Kill switch: "false" in kv_store stops work and clears the queue.
  let switchValue = null;
  engine = fakeEngine();
  door = createDoor({
    enabled: true, config, getDb: () => ({}), createEngine: () => engine, timers: fakeTimers(),
    readKillSwitch: async () => switchValue, logger: { log() {}, warn() {}, error() {} }
  });
  await door.start();
  await flush();
  switchValue = 'false';
  await door.refreshKillSwitch();
  assert.strictEqual(door.status().killed, true);
  assert.strictEqual(door.submitOrder({ n: 1 }), false);
  switchValue = 'true';
  await door.refreshKillSwitch();
  assert.strictEqual(door.status().active, true);

  console.log('facts door tests passed');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
