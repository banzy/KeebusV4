'use strict';

const { summarizeSegments } = require('./summary');
const round = value => Math.round(value * 10) / 10;

async function orderEvidence(db, line, segments, from, to, summary, check) {
  const groups = new Map();
  let unassignedSeconds = 0;
  for (const segment of segments) {
    const seconds = Math.max(0, Math.min(+new Date(to), +new Date(segment.end)) - Math.max(+new Date(from), +new Date(segment.start))) / 1000;
    const ref = typeof segment.orderRef === 'string' && segment.orderRef.trim() ? segment.orderRef : null;
    if (!ref) { unassignedSeconds += seconds; continue; }
    if (!groups.has(ref)) groups.set(ref, []);
    groups.get(ref).push(segment);
  }
  const selected = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 20);
  await check();
  const records = selected.length ? await db.collection('intel_order_runs').find({
    _id: { $in: selected.map(([ref]) => `${line}|${ref}`) }, line,
  }).limit(20).maxTimeMS(2000).toArray() : [];
  const metadata = new Map(records.map(row => [row.orderRef, row]));
  const reliable = summary.overlapSeconds === 0;
  const text = value => typeof value === 'string' ? value.slice(0, 160) : null;
  return {
    orderCount: groups.size, truncated: groups.size > selected.length,
    unassignedMinutes: reliable ? round(unassignedSeconds / 60) : null,
    attributedMinutes: reliable ? round((summary.coveredSeconds - unassignedSeconds) / 60) : null,
    missingMinutes: round(summary.missingSeconds / 60),
    rows: selected.map(([orderRef, rows]) => {
      const s = summarizeSegments(rows, from, to);
      const running = s.states.RUNNING || { seconds: 0, units: 0 };
      const stopped = s.states.STOPPED || { seconds: 0 };
      const record = metadata.get(orderRef);
      return { orderRef, productId: text(record?.productId), productName: text(record?.productName),
        observedFrom: new Date(Math.max(+new Date(from), Math.min(...rows.map(r => +new Date(r.start))))).toISOString(),
        observedTo: new Date(Math.min(+new Date(to), Math.max(...rows.map(r => +new Date(r.end))))).toISOString(),
        recordedUnits: reliable ? running.units + (s.states.GAP?.units || 0) : null,
        runningMinutes: reliable ? round(running.seconds / 60) : null,
        stoppedMinutes: reliable ? round(stopped.seconds / 60) : null,
        runningUnitsPerMinute: reliable && running.seconds > 0 && !running.partialUnits ? round(running.units * 60 / running.seconds) : null,
        attributedCountsComplete: reliable && !s.partialUnits && !s.states.UNKNOWN,
      };
    }),
    limitation: 'Only intervals explicitly tagged with an order are attributed. Totals cover those intervals, not the complete order. Product labels are the latest stored metadata, not historical snapshots. Unassigned and missing intervals cannot be allocated. Planned quantities and counter units are not confirmed comparable. A change of order does not prove a cause of downtime or speed changes.',
  };
}

module.exports = { orderEvidence };
