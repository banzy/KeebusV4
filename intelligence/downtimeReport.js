'use strict';

const MAX_DAYS = 31;
const MAX_STOPS = 5000;

function parseArgs(args, program = 'intelligence/downtimeReport.js') {
  if (args.length !== 3) {
    throw new Error(`Usage: node ${program} LINE FROM_ISO TO_ISO`);
  }
  const [line, fromValue, toValue] = args;
  if (!/^[A-Z0-9]{2,16}$/.test(line)) throw new Error('Invalid line');
  if (![fromValue, toValue].every((value) => /(?:Z|[+-]\d\d:\d\d)$/.test(value))) {
    throw new Error('Dates must include a timezone');
  }
  const from = new Date(fromValue);
  const to = new Date(toValue);
  const duration = to.getTime() - from.getTime();
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_DAYS * 86400000) {
    throw new Error(`Date range must be between 0 and ${MAX_DAYS} days`);
  }
  return { line, from, to };
}

function summarizeStops(records, { line, from, to }) {
  const rangeStart = from.getTime() / 1000;
  const rangeEnd = to.getTime() / 1000;
  const points = [];
  const counts = new Map();
  let invalidRecordCount = 0;

  for (const record of records) {
    const start = Number(record.from);
    const end = Number(record.to);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      invalidRecordCount += 1;
      continue;
    }
    const clippedStart = Math.max(start, rangeStart);
    const clippedEnd = Math.min(end, rangeEnd);
    if (clippedEnd <= clippedStart) continue;

    const code = String(record.subcat || 'UNSPECIFIED').trim() || 'UNSPECIFIED';
    counts.set(code, (counts.get(code) || 0) + 1);
    points.push({ time: clippedStart, code, change: 1 });
    points.push({ time: clippedEnd, code, change: -1 });
  }

  points.sort((a, b) => a.time - b.time);
  const active = new Map();
  const secondsByReason = new Map();
  let downtimeSeconds = 0;
  let ambiguousSeconds = 0;
  let previousTime = null;

  for (let i = 0; i < points.length;) {
    const time = points[i].time;
    if (previousTime !== null && time > previousTime && active.size) {
      const seconds = time - previousTime;
      // The automatic SAP marker is a fallback when a specific reason covers the same time.
      const codes = [...active.keys()].filter((code) => code !== 'SAPREPORTED');
      downtimeSeconds += seconds;
      if (codes.length > 1) {
        ambiguousSeconds += seconds;
      } else {
        const code = codes[0] || 'SAPREPORTED';
        secondsByReason.set(code, (secondsByReason.get(code) || 0) + seconds);
      }
    }
    while (i < points.length && points[i].time === time) {
      const { code, change } = points[i++];
      const count = (active.get(code) || 0) + change;
      if (count > 0) active.set(code, count);
      else active.delete(code);
    }
    previousTime = time;
  }

  return {
    line,
    basis: 'closed linestops_010 records',
    from: from.toISOString(),
    to: to.toISOString(),
    stopCount: [...counts.values()].reduce((sum, count) => sum + count, 0),
    invalidRecordCount,
    downtimeSeconds,
    ambiguousSeconds,
    reasons: [...counts].map(([code, stopCount]) => ({
      code,
      stopCount,
      seconds: secondsByReason.get(code) || 0
    })).sort((a, b) => b.seconds - a.seconds || a.code.localeCompare(b.code))
  };
}

async function run() {
  require('dotenv').config({ quiet: true });
  const { MongoClient } = require('mongodb');
  const { line, from, to } = parseArgs(process.argv.slice(2));
  if (!process.env.MONGO_URI || !process.env.MONGO_DB_NAME) {
    throw new Error('MONGO_URI and MONGO_DB_NAME are required');
  }

  const client = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const records = await client.db(process.env.MONGO_DB_NAME)
      .collection('linestops_010')
      .find({
        line,
        from: { $lt: to.getTime() / 1000 },
        to: { $gt: from.getTime() / 1000 }
      }, {
        projection: { _id: 0, from: 1, to: 1, subcat: 1 },
        limit: MAX_STOPS + 1,
        maxTimeMS: 5000
      })
      .toArray();
    if (records.length > MAX_STOPS) {
      throw new Error(`More than ${MAX_STOPS} stops; choose a shorter date range`);
    }
    console.log(JSON.stringify(summarizeStops(records, { line, from, to }), null, 2));
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { parseArgs, summarizeStops };
