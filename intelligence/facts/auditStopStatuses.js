'use strict';

// Read-only bounded comparison. Never scans the entire production collection.
const { MongoClient } = require('mongodb');
const { normalizeStopReport } = require('./reasons');

async function main() {
  const limit = Number(process.argv[2] || 1000);
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000) throw new Error('Limit must be an integer from 1 to 10000');
  if (!process.env.MONGO_URI || !process.env.MONGO_DB_NAME) throw new Error('Set MONGO_URI and MONGO_DB_NAME');
  const client = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB_NAME);
    const source = await db.collection('linestops_010').find({}).sort({ _id: -1 }).limit(limit).maxTimeMS(10000).toArray();
    const normalized = source.map(record => normalizeStopReport(record)).filter(Boolean);
    const ids = [...new Set(normalized.map(record => record._id))];
    const facts = await db.collection('intel_stop_reports').find({ _id: { $in: ids } }, { projection: { sapStatus: 1 } }).maxTimeMS(10000).toArray();
    const byId = new Map(facts.map(record => [record._id, record]));
    const seen = new Set();
    const transitions = {};
    let duplicates = 0, missing = 0, withoutStatus = 0, matched = 0;
    for (const record of normalized) {
      if (seen.has(record._id)) { duplicates++; continue; }
      seen.add(record._id);
      if (!record.sapStatus) { withoutStatus++; continue; }
      const fact = byId.get(record._id);
      if (!fact) { missing++; continue; }
      matched++;
      if (fact.sapStatus !== record.sapStatus) {
        const key = `${fact.sapStatus ?? '(missing)'} -> ${record.sapStatus}`;
        transitions[key] = (transitions[key] || 0) + 1;
      }
    }
    console.log(JSON.stringify({ scanned: source.length, invalid: source.length - normalized.length, duplicateSourceKeys: duplicates, withoutStatus, missingFacts: missing, matchedFacts: matched, transitions }, null, 2));
  } finally { await client.close(); }
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
