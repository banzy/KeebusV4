'use strict';

// Local, bounded catch-up. Run with the API/fact writer stopped.
require('dotenv').config();
const { MongoClient } = require('mongodb');
const config = require('../src/config/env');
const { createFactEngine, getFactConfig } = require('../intelligence/facts');

async function main() {
  if (!config.intelligence.enabled) throw new Error('Enable INTELLIGENCE_ENGINE_ENABLED first.');
  const uri = config.mongo.uri.replace(/\/\/[^@]*@/, '//');
  if (!/^mongodb:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(uri)) throw new Error('This command requires localhost MongoDB.');
  const client = new MongoClient(config.mongo.uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(config.mongo.dbName);
    const check = async () => {
      const row = await db.collection('kv_store').findOne({ key: 'intelligence:enabled' });
      if (row && (!row.expiresAt || new Date(row.expiresAt) > new Date()) && [false, 'false', '0', 'off'].includes(row.value)) throw new Error('Intelligence kill switch is active.');
    };
    await check();
    const engine = createFactEngine({ db, config: getFactConfig({ readBatch: 200 }) });
    await engine.init();
    for (const name of engine.followedCollections()) {
      const checkpoint = await db.collection('intel_checkpoints').findOne({ _id: `cursor:${name}` });
      if (!checkpoint?.lastRawId) throw new Error('An existing checkpoint is required for catch-up.');
      let more = true, batches = 0;
      while (more && batches < 100) {
        await check();
        more = (await engine.followCollection(name)).more;
        batches++;
      }
      console.log(JSON.stringify({ collection: name, batches, caughtUp: !more, stats: engine.stats() }));
      if (more) throw new Error('Batch limit reached; catch-up remains incomplete.');
    }
  } finally { await client.close(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
