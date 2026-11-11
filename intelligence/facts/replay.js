'use strict';

// Replays recorded readings, order snapshots and stop reports through the fact
// engine, in arrival order, to check the facts against known days.
//
//   node intelligence/facts/replay.js --from 2025-12-04T00:00:00Z --to 2025-12-05T12:00:00Z \
//        --lines B12,B13 [--reset] [--tz Europe/Madrid]
//
// Local databases only: it filters the source collections by time, which scans
// them. It refuses any MONGO_URI that is not localhost unless --force is given.
// Device checkpoints are kept in memory, so live positions are never moved.

const { MongoClient } = require('mongodb');
const { DEVICE_METADATA } = require('../deviceMetadata');
const { createFactEngine, rawCollectionName } = require('./engine');
const { clearFacts, FACT_COLLECTIONS } = require('./collections');

function parseArgs(argv) {
  const args = { reset: false, force: false, tz: 'Europe/Madrid' };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--reset') args.reset = true;
    else if (key === '--force') args.force = true;
    else if (key.startsWith('--')) args[key.slice(2)] = argv[i + 1], i += 1;
  }
  return args;
}

function eventTime(event) {
  return event.at.getTime();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const from = new Date(args.from);
  const to = new Date(args.to);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || to <= from) {
    throw new Error('Give --from and --to as ISO dates, with --to after --from');
  }
  const uri = process.env.MONGO_URI || 'mongodb://localhost';
  if (!/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(uri.replace(/\/\/[^@]*@/, '//')) && !args.force) {
    throw new Error('Refusing to replay against a non-local database (use --force to override)');
  }
  const lines = args.lines ? args.lines.split(',').map((line) => line.trim()) : null;
  const mappings = DEVICE_METADATA.filter((m) => m.enabled && (!lines || lines.includes(m.line)));
  if (!mappings.length) throw new Error('No enabled line matches --lines');
  const devices = [...new Set(mappings.map((m) => m.deviceId))];
  const lineNames = [...new Set(mappings.map((m) => m.line))];

  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(process.env.MONGO_DB_NAME || 'keebus');
    if (args.reset) {
      const cleared = await clearFacts(db, Object.values(FACT_COLLECTIONS));
      console.log('cleared', cleared);
    }

    const events = [];
    for (const name of [...new Set(devices.map(rawCollectionName))]) {
      const docs = await db.collection(name)
        .find({ idDevice: { $in: devices }, idTime: { $gte: from, $lte: to } })
        .sort({ _id: 1 })
        .toArray();
      for (const doc of docs) events.push({ type: 'reading', at: doc.idTime, doc });
    }
    const companies = [...new Set(devices.map((id) => id.substring(2, 5)))];
    for (const company of companies) {
      const docs = await db.collection(`orders_${company}`)
        .find({ line: { $in: lineNames }, tmsNow: { $gte: from.getTime() - 3600000, $lte: to.getTime() } })
        .toArray();
      for (const doc of docs) events.push({ type: 'order', at: new Date(Number(doc.tmsNow)), doc });
    }
    const stops = await db.collection('linestops_010')
      .find({ line: { $in: lineNames }, from: { $gte: from.getTime() / 1000, $lte: to.getTime() / 1000 } })
      .toArray();
    for (const doc of stops) {
      const reported = Number(doc.time) > 0 ? new Date(Number(doc.time)) : new Date(Number(doc.to) * 1000);
      events.push({ type: 'stop', at: reported, doc });
    }
    events.sort((a, b) => eventTime(a) - eventTime(b));

    const engine = createFactEngine({ db, mappings });
    await engine.init();
    const started = Date.now();
    for (const event of events) {
      if (event.type === 'reading') {
        await engine.applyRawReading(String(event.doc.idDevice), event.doc, { persist: false });
      } else if (event.type === 'order') {
        await engine.applyOrder(event.doc);
      } else {
        await engine.applyReport(event.doc);
      }
    }
    console.log(`replayed ${events.length} events in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    console.log(engine.stats());
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
