'use strict';

const { summarizeSegments } = require('./summary');
const { unionMs } = require('./reasons');
const { DEVICE_METADATA } = require('../deviceMetadata');
const { orderEvidence } = require('./orderEvidence');

const LINES = [...new Set(DEVICE_METADATA.filter(x => x.enabled).map(x => x.line))];
const bad = message => Object.assign(new Error(message), { statusCode: 400 });
const round = value => Math.round(value * 10) / 10;

async function bounded(db, collection, filter, limit = 10000) {
  const rows = await db.collection(collection).find(filter).sort({ start: 1 })
    .limit(limit + 1).maxTimeMS(3000).toArray();
  if (rows.length > limit) throw bad('There is too much data in this interval. Please choose a shorter period.');
  return rows;
}

async function availability(db, check = async () => {}) {
  // Use the line/start index, including on historical synchronized datasets.
  const results = [];
  for (const line of LINES) {
    await check();
    const first = await db.collection('intel_segments').find({ line }).sort({ start: 1 }).limit(1).maxTimeMS(2000).next();
    const last = await db.collection('intel_segments').find({ line }).sort({ start: -1 }).limit(1).maxTimeMS(2000).next();
    results.push({ line, from: first ? first.start : null, to: last ? last.end : null });
  }
  return results;
}

async function investigate(db, { line, from, to }, check = async () => {}) {
  if (!LINES.includes(line)) throw bad('Unknown factory line.');
  const start = new Date(from), end = new Date(to);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || end <= start || end - start > 7 * 86400000 + 3600000) {
    throw bad('Choose an interval of up to seven days.');
  }
  await check();
  // Overlap query deliberately has no fixed five-minute lookback: imported
  // segments may use a different producer slot size.
  const segments = await bounded(db, 'intel_segments', { line, start: { $lt: end }, end: { $gt: start } });
  const summary = summarizeSegments(segments, start, end);
  const unknown = summary.states.UNKNOWN || { seconds: 0 };
  const state = name => summary.states[name] || { seconds: 0, units: 0 };
  const reliable = summary.overlapSeconds === 0;
  const hasData = segments.length > 0;
  const warnings = [];
  if (!hasData) warnings.push('No production facts are available for this period.');
  if (summary.missingSeconds) warnings.push('Missing telemetry is not counted as downtime.');
  if (!reliable) warnings.push('Overlapping facts make production totals unreliable; totals are withheld.');
  if (summary.partialUnits) warnings.push('Output from segments crossing the selected boundaries is excluded.');
  if (unknown.seconds) warnings.push('Counter resets or missing counter values leave some output unknown.');
  if (state('GAP').seconds) warnings.push('Movement occurred during reporting gaps, but its timing is unknown.');
  if (segments.some(s => s.gapSec > 0 && s.state === 'STOPPED')) warnings.push('Some stopped time is inferred from unchanged counters across reporting gaps.');
  warnings.push('Counts split across time slots may be allocated estimates. Operator reports describe reported reasons, not proven root causes.');

  const stoppedRanges = segments.filter(s => s.state === 'STOPPED')
    .map(s => [Math.max(+start, +new Date(s.start)), Math.min(+end, +new Date(s.end))]);
  await check();
  const reports = await bounded(db, 'intel_stop_reports', { line, start: { $lt: end }, end: { $gt: start } }, 1000);
  await check();
  const codes = await bounded(db, 'intel_stop_codes', { line }, 1000);
  const labels = new Map(codes.map(c => [c.code, c.text]));
  const byCode = new Map(), explainedRanges = [];
  for (const report of reports) {
    // A report without a reason is not an explanation. Free text and operator
    // identities never go to an LLM or the answer payload.
    // SAPREPORTED is an automatic reporting marker, not a cause code.
    if (!report.subcat || report.subcat === 'SAPREPORTED') continue;
    const key = `${report.category || ''}|${report.subcat || ''}`;
    if (!byCode.has(key)) byCode.set(key, { code: report.subcat || report.category,
      label: labels.get(report.subcat) || report.subcat || report.category, ranges: [], reportIds: [] });
    const entry = byCode.get(key);
    for (const [a, b] of stoppedRanges) {
      const overlap = [Math.max(a, +new Date(report.start)), Math.min(b, +new Date(report.end))];
      if (overlap[1] > overlap[0]) { entry.ranges.push(overlap); explainedRanges.push(overlap); }
    }
    entry.reportIds.push(String(report._id));
  }
  const explained = reliable ? unionMs(explainedRanges) / 1000 : null;
  const reasons = reliable ? [...byCode.values()].map(({ ranges, ...r }) => ({ ...r, seconds: unionMs(ranges) / 1000 }))
    .filter(r => r.seconds > 0).sort((a, b) => b.seconds - a.seconds) : [];
  if (reasons.reduce((sum, r) => sum + r.seconds, 0) > explained) warnings.push('Different reported reasons overlap. Their durations must not be added together.');
  const running = state('RUNNING');
  if (running.partialUnits) warnings.push('Running speed is unavailable because the interval cuts through a running segment.');
  const metrics = {
    recordedUnits: reliable && hasData ? running.units + state('GAP').units : null,
    runningMinutes: reliable && hasData ? round(running.seconds / 60) : null,
    stoppedMinutes: reliable && hasData ? round(state('STOPPED').seconds / 60) : null,
    gapMinutes: reliable && hasData ? round(state('GAP').seconds / 60) : null,
    unknownMinutes: reliable && hasData ? round(unknown.seconds / 60) : null,
    runningUnitsPerMinute: reliable && !running.partialUnits && running.seconds > 0 ? round(running.units * 60 / running.seconds) : null,
    explainedStopMinutes: reliable && hasData ? round(explained / 60) : null,
    unexplainedStopMinutes: reliable && hasData ? round(Math.max(0, state('STOPPED').seconds - explained) / 60) : null,
  };
  const timeline = [];
  for (const s of segments) {
    const a = Math.max(+start, +new Date(s.start)), b = Math.min(+end, +new Date(s.end));
    const last = timeline[timeline.length - 1];
    if (last && last.state === s.state && +new Date(last.end) === a) last.end = new Date(b).toISOString();
    else timeline.push({ id: String(s._id), start: new Date(a).toISOString(), end: new Date(b).toISOString(), state: s.state });
  }
  const longestStops = reliable ? timeline.filter(item => item.state === 'STOPPED')
    .map(item => ({ ...item, minutes: round((new Date(item.end) - new Date(item.start)) / 60000) }))
    .sort((a, b) => b.minutes - a.minutes).slice(0, 5) : [];
  const orders = await orderEvidence(db, line, segments, start, end, summary, check);
  await check();
  const notes = await require('./memory').readNotes(db, line, start, end);
  return { line, from: start.toISOString(), to: end.toISOString(), metrics, orders,
    operationalContext: notes.slice(0, 20), contextTruncated: notes.length > 20,
    coverage: { coveredSeconds: summary.coveredSeconds, missingSeconds: summary.missingSeconds,
      overlapSeconds: summary.overlapSeconds, unitsComplete: summary.unitsComplete && hasData,
      segmentCount: segments.length },
    reasons: reasons.slice(0, 10).map(r => ({ ...r, minutes: round(r.seconds / 60), reportIds: r.reportIds.slice(0, 20) })),
    warnings, longestStops,
    timeline: timeline.slice(0, 200), timelineTruncated: timeline.length > 200 };
}

module.exports = { investigate, availability, LINES };
