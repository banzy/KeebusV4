'use strict';

// Limited to terminal success: never overwrite newer or ambiguous facts.
const { MongoClient } = require('mongodb');
const { normalizeStopReport } = require('./reasons');

async function reconcile(db, { limit, apply = false, before = null }) {
  const source = db.collection('linestops_010');
  const facts = db.collection('intel_stop_reports');
  if (apply) {
    const indexes = await source.indexes();
    const indexed = indexes.some(index => {
      const keys = Object.keys(index.key);
      return !index.partialFilterExpression && !index.sparse &&
        ['line', 'from', 'to'].every((key, i) => keys[i] === key);
    });
    if (!indexed) throw new Error('Apply requires a non-partial, non-sparse index beginning with line, from, to; preview is still available');
  }
  const rows = await source.find(before ? { _id: { $lt: before } } : {}).sort({ _id: -1 }).limit(limit).maxTimeMS(10000).toArray();
  const grouped = new Map();
  for (const row of rows) {
    const report = normalizeStopReport(row);
    if (!report) continue;
    const items = grouped.get(report._id) || [];
    items.push({ row, report });
    grouped.set(report._id, items);
  }
  const targets = await facts.find({ _id: { $in: [...grouped.keys()] } }, { projection: { sapStatus: 1 } }).maxTimeMS(10000).toArray();
  const byId = new Map(targets.map(row => [row._id, row]));
  const result = { scanned: rows.length, nextBefore: rows.length ? rows[rows.length - 1]._id : null, ambiguous: 0, candidates: 0, applied: 0, changedSincePreview: 0 };
  for (const [id, entries] of grouped) {
    if (entries.length !== 1) { result.ambiguous++; continue; }
    const { row, report } = entries[0];
    if (report.sapStatus !== 'created' || byId.get(id)?.sapStatus !== 'pending') continue;
    result.candidates++;
    if (!apply) continue;
    // Refuse ambiguous source keys, including duplicates outside this batch.
    const matching = await source.find({ line: row.line, from: row.from, to: row.to }).limit(2).maxTimeMS(10000).toArray();
    if (matching.length !== 1 || matching[0].sapStatus !== 'created') { result.changedSincePreview++; continue; }
    const update = await facts.updateOne({ _id: id, sapStatus: 'pending' }, { $set: { sapStatus: 'created' } });
    if (update.modifiedCount === 1) result.applied++; else result.changedSincePreview++;
  }
  return result;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--apply' && !/^\d+$/.test(arg))) throw new Error('Usage: reconcileStopStatuses.js [limit] [--apply]');
  const limit = Number(args.find(arg => /^\d+$/.test(arg)) || 1000);
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000) throw new Error('Limit must be 1–10000');
  if (!process.env.MONGO_URI || !process.env.MONGO_DB_NAME) throw new Error('Set MONGO_URI and MONGO_DB_NAME');
  const client = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    console.log(JSON.stringify({ mode: args.includes('--apply') ? 'apply' : 'preview', ...await reconcile(client.db(process.env.MONGO_DB_NAME), { limit, apply: args.includes('--apply') }) }, null, 2));
  } finally { await client.close(); }
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { reconcile };
