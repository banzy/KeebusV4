'use strict';

const { inspectIntelligenceSchema, prepareIntelligenceSchema } = require('./collections');

async function run() {
  const apply = process.argv.length === 3 && process.argv[2] === '--apply';
  if (process.argv.length > (apply ? 3 : 2)) {
    throw new Error('Usage: node intelligence/prepareSchema.js [--apply]');
  }
  require('dotenv').config({ quiet: true });
  const { MongoClient } = require('mongodb');
  if (!process.env.MONGO_URI || !process.env.MONGO_DB_NAME) {
    throw new Error('MONGO_URI and MONGO_DB_NAME are required');
  }

  const client = new MongoClient(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    retryWrites: false
  });
  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB_NAME);
    const before = await inspectIntelligenceSchema(db);
    const after = apply ? await prepareIntelligenceSchema(db) : null;
    console.log(JSON.stringify({ applied: apply, before, after }, null, 2));
  } finally {
    await client.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
