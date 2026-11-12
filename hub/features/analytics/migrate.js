'use strict';

// Copies the analytics collections from the Keebus database into the hub
// database on the same MongoDB server. Safe to run repeatedly and while the
// site is live; it never changes or deletes anything in the source.
//
//   node hub/features/analytics/migrate.js            preview (writes nothing)
//   node hub/features/analytics/migrate.js --apply    copy
//
// Source: MONGO_URI + MONGO_DB_NAME. Target: the same server, database HUB_DB_NAME
// (default "hub").
//
// Events (analytics_visits, analytics_downloads) are copied with their original
// _id, so a second run adds only what is new. Counters (analytics_counters) are
// copied as a delta against what the previous run copied (recorded in the hub
// database, collection `migrations`), so increments made by the new code in the
// meantime are never overwritten.
//
// Cutover: 1) run --apply   2) deploy the hub code   3) run --apply again to pick
// up what the old code recorded between step 1 and the restart. Later runs copy
// nothing. Drop the old collections from the Keebus database by hand once
// stats look right.

const EVENT_COLLECTIONS = ['analytics_visits', 'analytics_downloads'];
const MARKER_ID = 'analytics-counters';
const BATCH = 1000;

async function copyEvents({ source, target, apply, name }) {
  const total = await source.collection(name).countDocuments({});
  let missing = 0;
  let batch = [];

  const flush = async () => {
    if (!batch.length) return;
    if (apply) {
      const result = await target.collection(name).bulkWrite(batch, { ordered: false });
      missing += result.upsertedCount === undefined ? batch.length : result.upsertedCount;
    } else {
      const ids = batch.map((op) => op.updateOne.filter._id);
      const existing = await target.collection(name).find({ _id: { $in: ids } }, { projection: { _id: 1 } }).toArray();
      missing += batch.length - existing.length;
    }
    batch = [];
  };

  for await (const { _id, ...doc } of source.collection(name).find({}).sort({ _id: 1 })) {
    batch.push({ updateOne: { filter: { _id }, update: { $setOnInsert: doc }, upsert: true } });
    if (batch.length >= BATCH) await flush();
  }
  await flush();
  return { name, total, copied: missing };
}

async function copyCounters({ source, target, apply }) {
  const current = await source.collection('analytics_counters').find({}).toArray();
  const marker = await target.collection('migrations').find({ _id: MARKER_ID }).toArray();
  const previous = new Map(((marker[0] && marker[0].counters) || []).map((c) => [c.site, c]));

  const deltas = [];
  for (const c of current) {
    const before = previous.get(c.site) || { visits: 0, downloads: 0 };
    const visits = (c.visits || 0) - (before.visits || 0);
    const downloads = (c.downloads || 0) - (before.downloads || 0);
    if (visits || downloads) deltas.push({ site: c.site, visits, downloads });
  }

  if (apply && deltas.length) {
    await target.collection('analytics_counters').bulkWrite(
      deltas.map((d) => ({
        updateOne: {
          filter: { site: d.site },
          update: { $inc: { visits: d.visits, downloads: d.downloads } },
          upsert: true,
        },
      })),
    );
    await target.collection('migrations').updateOne(
      { _id: MARKER_ID },
      {
        $set: {
          counters: current.map((c) => ({ site: c.site, visits: c.visits || 0, downloads: c.downloads || 0 })),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
  }
  return { name: 'analytics_counters', sites: current.length, changed: deltas };
}

async function migrateAnalytics({ source, target, apply = false }) {
  const events = [];
  for (const name of EVENT_COLLECTIONS) events.push(await copyEvents({ source, target, apply, name }));
  const counters = await copyCounters({ source, target, apply });
  return { apply, events, counters };
}

async function main() {
  require('dotenv').config({ quiet: true });
  const { MongoClient } = require('mongodb');
  const apply = process.argv.includes('--apply');
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
  const sourceName = process.env.MONGO_DB_NAME || 'keebus';
  const targetName = process.env.HUB_DB_NAME || 'hub';
  if (sourceName === targetName) throw new Error('Source and hub database are the same.');

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  try {
    console.log(`${apply ? 'COPY' : 'PREVIEW'}: ${sourceName} -> ${targetName}`);
    const result = await migrateAnalytics({ source: client.db(sourceName), target: client.db(targetName), apply });
    for (const e of result.events) {
      console.log(`${e.name}: ${e.total} in source, ${e.copied} ${apply ? 'copied' : 'to copy'}`);
    }
    const c = result.counters;
    console.log(`analytics_counters: ${c.sites} sites, ${c.changed.length} ${apply ? 'updated' : 'to update'}`);
    for (const d of c.changed) console.log(`  ${d.site}: visits ${d.visits >= 0 ? '+' : ''}${d.visits}, downloads ${d.downloads >= 0 ? '+' : ''}${d.downloads}`);
    if (!apply) console.log('Nothing written. Run again with --apply to copy.');
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  });
}

module.exports = { migrateAnalytics };
