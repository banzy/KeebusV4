'use strict';

const { summarizeSegments } = require('./summary');
const { DEVICE_METADATA } = require('../deviceMetadata');
const MAX_SEGMENTS = 5000;

function bad(message) { const e = new Error(message); e.statusCode = 400; return e; }

async function answerQuestion(db, input = {}) {
  const { question, line, from, to } = input;
  const types = ['production', 'downtime', 'overview'];
  if (!types.includes(question)) throw bad('question must be production, downtime, or overview');
  if (typeof line !== 'string' || !DEVICE_METADATA.some(item => item.enabled && item.line === line)) throw bad('Unknown line');
  if (typeof from !== 'string' || typeof to !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(from) || !/(Z|[+-]\d\d:\d\d)$/.test(to)) throw bad('from and to require ISO timestamps with timezone');
  const start = new Date(from), end = new Date(to);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || end <= start || end - start > 86400000) throw bad('Interval must be positive and no longer than 24 hours');
  const records = await db.collection('intel_segments').find({ line, start: { $gte: new Date(+start - 300000), $lt: end }, end: { $gt: start } }).sort({ start: 1 }).limit(MAX_SEGMENTS + 1).maxTimeMS(3000).toArray();
  if (records.length > MAX_SEGMENTS) { const e = new Error('Too many segments; choose a shorter interval'); e.statusCode = 400; throw e; }
  const evidence = summarizeSegments(records, start, end);
  const state = name => evidence.states[name] || { seconds: 0, units: 0 };
  const rounded = number => Math.round(number * 10) / 10;
  let answer;
  if (!records.length) answer = `No production facts are available for ${line} in that interval.`;
  else if (evidence.overlapSeconds) answer = `Overlapping facts prevent reliable totals for ${line}.`;
  else if (question === 'production') answer = `For ${line}, recorded segments contain ${state('RUNNING').units} running units and ${state('GAP').units} units during reporting gaps.`;
  else if (question === 'downtime') answer = `For ${line}, the recorded stopped time was ${rounded(state('STOPPED').seconds / 60)} minutes. Stop causes are not included in this answer.`;
  else answer = `For ${line}, recorded segments show ${rounded(state('RUNNING').seconds / 60)} minutes running, ${rounded(state('STOPPED').seconds / 60)} minutes stopped, and ${state('RUNNING').units + state('GAP').units} recorded units.`;
  if (records.length && !evidence.overlapSeconds) {
    if (evidence.missingSeconds) answer += ` ${rounded(evidence.missingSeconds / 60)} minutes of data are missing.`;
    if (evidence.partialUnits) answer += ' Counts from segments crossing interval boundaries are excluded.';
    if (state('UNKNOWN').seconds) answer += ' Some output is unknown because counter data is incomplete.';
  }
  return { question, line, answer, evidence: { ...evidence, segmentCount: records.length }, limitations: ['UTC instants; stop causes and planned versus unplanned time are not inferred.', 'Output during gaps is recorded but timing within the gap is unknown.'] };
}
module.exports = { answerQuestion };
