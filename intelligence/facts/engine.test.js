'use strict';

const assert = require('assert');
const { createFactEngine } = require('./engine');
const { getFactConfig } = require('./config');
const { createFakeDb } = require('./testing/fakeDb');

const MAPPINGS = [
  { deviceId: '110100009', line: 'L1', station: 'L1', counterKey: 'CN1', enabled: true },
  { deviceId: '110100009', line: 'L2', station: 'L2', counterKey: 'CN2', enabled: true }
];
const BASE = Date.parse('2025-12-04T20:00:00Z');
let sequence = 0;

// ObjectId-like ids: fixed-length hex, increasing with arrival.
function doc(offsetSec, cn1, cn2) {
  sequence += 1;
  return {
    _id: `6a${String(sequence).padStart(22, '0')}`,
    idDevice: '110100009',
    idTime: new Date(BASE + offsetSec * 1000),
    reads: [{ k: 'CN1', v: cn1 }, { k: 'CN2', v: cn2 }]
  };
}

async function run() {
  const db = createFakeDb();
  const engine = createFactEngine({ db, mappings: MAPPINGS, config: getFactConfig({ readBatch: 3 }) });
  await engine.init();

  // An order arrives before the readings.
  await engine.applyOrder({
    line: 'L1', ref: '000012529501', status: 'processing', time_start: BASE / 1000 - 3600,
    num_items: 1000, items_box: 12, unit: '110100009', company: '010', tmsNow: BASE - 60000
  });

  // L1 runs, stops 60 s (micro), runs, then a 2-minute gap with movement.
  // L2 never moves: one long stop.
  const readings = [
    doc(0, 1000, 50),
    doc(20, 1025, 50),
    doc(40, 1050, 50),
    doc(60, 1050, 50),
    doc(80, 1050, 50),
    doc(100, 1050, 50),
    doc(120, 1075, 50),
    doc(240, 1225, 50),
    doc(260, 1250, 50),
    doc(320, 1325, 50)
  ];
  for (const reading of readings) await db.collection('kvalues_010').insertOne(reading);

  // First pass only sets the starting position: collection starts "now".
  let result = await engine.followCollection('kvalues_010');
  assert.strictEqual(result.started, true);
  assert.strictEqual(db.all('intel_segments').length, 0);

  // Start position is the newest document, so rewind it to replay from the first.
  await db.collection('intel_checkpoints').updateOne(
    { _id: 'cursor:kvalues_010' }, { $set: { lastRawId: '6a' + '0'.repeat(22) } }
  );
  const engine2 = createFactEngine({ db, mappings: MAPPINGS, config: getFactConfig({ readBatch: 3 }) });
  await engine2.init();
  do {
    result = await engine2.followCollection('kvalues_010');
  } while (result.more);

  const l1 = db.all('intel_segments').filter((s) => s.line === 'L1').sort((a, b) => a.start - b.start);
  const l1Units = l1.reduce((sum, s) => sum + s.units, 0);
  const l1Seconds = l1.reduce((sum, s) => sum + s.durationSec, 0);
  assert.strictEqual(l1Units, 1325 - 1000, 'every L1 unit is counted once');
  assert.strictEqual(l1Seconds, 320, 'every L1 second is covered once');
  assert.deepStrictEqual(l1.map((s) => s.state), ['RUNNING', 'STOPPED', 'RUNNING', 'GAP', 'RUNNING', 'RUNNING']);
  // The 120->240 gap with movement is its own segment; the 260->320 interval
  // is split at the 20:05 slot boundary.
  assert.strictEqual(l1[3].start.toISOString(), '2025-12-04T20:02:00.000Z');
  assert.strictEqual(l1[3].units, 150);
  assert.strictEqual(l1[3].gapSec, 120);
  assert.strictEqual(l1[4].end.toISOString(), '2025-12-04T20:05:00.000Z');
  assert.strictEqual(l1[5].start.toISOString(), '2025-12-04T20:05:00.000Z');
  assert.strictEqual(l1[4].units + l1[5].units, 1325 - 1225);
  assert.strictEqual(l1[0].units * 60 / l1[0].durationSec, 75, 'speed is taken over the segment');
  assert.ok(!('maxSpeed' in l1[0]));
  assert.ok(l1.every((s) => s.orderRef === '000012529501'), 'segments carry the current order');

  const stops = db.all('intel_stops').sort((a, b) => a.start - b.start);
  const l1Stops = stops.filter((s) => s.line === 'L1');
  assert.strictEqual(l1Stops.length, 1);
  assert.strictEqual(l1Stops[0].durationSec, 60);
  assert.strictEqual(l1Stops[0].open, false);
  assert.strictEqual(l1Stops[0].kind, 'micro');
  const l2Stops = stops.filter((s) => s.line === 'L2');
  assert.strictEqual(l2Stops.length, 1);
  assert.strictEqual(l2Stops[0].open, true, 'L2 is still stopped');
  assert.strictEqual(l2Stops[0].durationSec, 320);

  // Replaying the same readings changes nothing.
  const before = JSON.stringify(db.all('intel_segments')) + JSON.stringify(db.all('intel_stops'));
  for (const reading of readings) await engine2.applyRawReading('110100009', reading);
  const fresh = createFactEngine({ db, mappings: MAPPINGS });
  await fresh.init();
  for (const reading of readings) await fresh.applyRawReading('110100009', reading);
  let after = JSON.stringify(db.all('intel_segments')) + JSON.stringify(db.all('intel_stops'));
  assert.strictEqual(after, before, 'replay is exactly-once');

  // Crash after the fact writes but before the checkpoint: the checkpoint is
  // behind, and the row guards alone must stop double counting.
  const snapshot = () => JSON.stringify({
    segments: db.all('intel_segments').map(({ updatedAt, ...rest }) => rest),
    stops: db.all('intel_stops').map(({ updatedAt, ...rest }) => rest)
  });
  const beforeCrash = snapshot();
  const behind = readings[5];
  await db.collection('intel_checkpoints').updateOne(
    { _id: 'device:110100009' },
    { $set: { lastRawId: behind._id, seenRawId: behind._id, lastTime: behind.idTime, lastReads: behind.reads } }
  );
  const restarted = createFactEngine({ db, mappings: MAPPINGS });
  await restarted.init();
  for (const reading of readings.slice(6)) await restarted.applyRawReading('110100009', reading);
  assert.deepStrictEqual(JSON.parse(snapshot()), JSON.parse(beforeCrash), 'facts unchanged after a crash replay');
  assert.ok(restarted.stats().alreadyApplied > 0);

  // Crash between the stop write and the segment write of one reading (240->260,
  // inside one slot): the L2 stop has it, neither segment does. Replaying it
  // must complete the segments without opening a second stop.
  {
    const crashDb = createFakeDb();
    const first = createFactEngine({ db: crashDb, mappings: MAPPINGS });
    await first.init();
    for (const reading of readings.slice(0, 9)) await first.applyRawReading('110100009', reading);
    const crashSnapshot = () => JSON.stringify({
      segments: crashDb.all('intel_segments').map(({ updatedAt, ...rest }) => rest),
      stops: crashDb.all('intel_stops').map(({ updatedAt, ...rest }) => rest)
    });
    const complete = crashSnapshot();
    const [r7, r8] = [readings[7], readings[8]];
    for (const line of ['L1', 'L2']) {
      const latest = crashDb.all('intel_segments').filter((s) => s.line === line).sort((a, b) => b.start - a.start)[0];
      await crashDb.collection('intel_segments').updateOne(
        { _id: latest._id },
        {
          $set: { lastRawId: r7._id, end: r7.idTime },
          $inc: { durationSec: -20, units: line === 'L1' ? -25 : 0, samples: -1 }
        }
      );
    }
    await crashDb.collection('intel_checkpoints').updateOne(
      { _id: 'device:110100009' },
      { $set: { lastRawId: r7._id, seenRawId: r7._id, lastTime: r7.idTime, lastReads: r7.reads } }
    );
    assert.notStrictEqual(crashSnapshot(), complete);
    const recovered = createFactEngine({ db: crashDb, mappings: MAPPINGS });
    await recovered.init();
    await recovered.applyRawReading('110100009', r8);
    assert.deepStrictEqual(JSON.parse(crashSnapshot()), JSON.parse(complete), 'no duplicate stop, segments completed');
  }

  // SAP stop types seen on the route give the code its text.
  const types = await engine2.applyStopTypes({
    line: 'L1',
    types: [
      { grupo: 'Línea', grund: 'IL46', grdtx: 'IL46-Ajustes etiquetadora' },
      { grupo: 'Línea', grund: 'IL07', grdtx: 'IL07-Falta material' },
      { grupo: 'Línea', grund: '' }
    ]
  });
  assert.strictEqual(types.codes, 2);
  assert.strictEqual((await engine2.applyStopTypes({ line: 'L1', types: { error: 'SAP down' } })).status, 'skipped');

  // A report that arrives after the stop is attached to it.
  await engine2.applyReport({
    line: 'L1', from: (BASE + 40000) / 1000, to: (BASE + 100000) / 1000,
    category: '0', subcat: 'IL46', msg: 'ajustes etiqueta', unit: ['110100009']
  });
  const explained = db.all('intel_stops').find((s) => s.line === 'L1');
  assert.strictEqual(explained.primaryReason, 'IL46');
  assert.strictEqual(explained.reasons[0].text, 'Ajustes etiquetadora');
  assert.strictEqual(explained.explainedSec, 60);
  assert.strictEqual(explained.coverage, 1);

  // The same report sent again with fewer fields does not erase its reason.
  await engine2.applyReport({ line: 'L1', from: (BASE + 40000) / 1000, to: (BASE + 100000) / 1000 });
  assert.strictEqual(db.all('intel_stop_reports')[0].subcat, 'IL46');

  // Order status history is appended only when the status changes.
  for (const status of ['processing', 'processing', 'cleaning', 'cleaning', 'ended']) {
    await engine2.applyOrder({ line: 'L1', ref: '000012529501', status, time_start: BASE / 1000 + 3600, tmsNow: BASE + 400000 });
  }
  const order = db.all('intel_order_runs')[0];
  assert.deepStrictEqual(order.statusHistory.map((h) => h.status), ['processing', 'cleaning', 'ended']);
  assert.strictEqual(order.timeStarts.length, 2, 'both time_start values are kept, one run');
  assert.strictEqual(db.all('intel_order_runs').length, 1);

  // Out-of-order readings are counted and do not move the previous reading.
  const late = doc(300, 1300, 50);
  await engine2.applyRawReading('110100009', late);
  assert.strictEqual(engine2.stats().outOfOrder, 1);

  console.log('facts engine tests passed');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
