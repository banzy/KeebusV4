'use strict';
const assert = require('assert');
const { createFactEngine } = require('./engine');
const { createFakeDb } = require('./testing/fakeDb');
const mappings = [{ deviceId: '110100009', line: 'L1', counterKey: 'CN1', enabled: true }];
const base = Date.parse('2026-12-03T00:00:00Z');
const raw = (id, seconds, count) => ({ _id: String(id).padStart(24, '0'), idDevice: '110100009',
  idTime: new Date(base + seconds * 1000), reads: [{ k: 'CN1', v: count }] });
async function run() {
  const db = createFakeDb(), engine = createFactEngine({ db, mappings });
  await engine.init();
  await engine.applyOrder({ line: 'L1', ref: 'A', status: 'processing', tmsNow: base });
  await engine.applyRawReading('110100009', raw(1, 0, 0));
  await engine.applyRawReading('110100009', raw(2, 20, 20));
  await engine.applyOrder({ line: 'L1', ref: 'B', status: 'processing', tmsNow: base + 20000 });
  await engine.applyRawReading('110100009', raw(3, 40, 40));
  assert.deepStrictEqual(db.all('intel_segments').map(s => [s.orderRef, s.units]), [['A', 20], ['B', 20]]);

  for (const failAt of [2, 3]) {
    const crashDb = createFakeDb(), first = createFactEngine({ db: crashDb, mappings });
    await first.init();
    const a = raw(1, 280, 0), b = raw(2, 620, 340);
    await first.applyRawReading('110100009', a);
    const original = crashDb.collection.bind(crashDb); let writes = 0;
    crashDb.collection = name => {
      const col = original(name);
      return name !== 'intel_segments' ? col : { ...col, updateOne: async (...args) => {
        if (++writes === failAt) throw new Error('injected slot failure');
        return col.updateOne(...args);
      } };
    };
    await assert.rejects(first.applyRawReading('110100009', b), /injected/);
    crashDb.collection = original;
    const restarted = createFactEngine({ db: crashDb, mappings }); await restarted.init();
    await restarted.applyRawReading('110100009', b);
    await restarted.applyRawReading('110100009', b);
    const segments = crashDb.all('intel_segments');
    assert.equal(segments.reduce((n, s) => n + s.units, 0), 340);
    assert.equal(segments.reduce((n, s) => n + s.durationSec, 0), 340);
    assert.equal(segments.length, 3);
  }
  console.log('order boundary and interrupted multi-slot recovery tests passed');
}
run().catch(e => { console.error(e); process.exitCode = 1; });
