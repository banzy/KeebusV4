'use strict';

// Deterministic evidence from fact segments. Missing time is not downtime.
function summarizeSegments(segments, from, to) {
  const start = new Date(from).getTime(), end = new Date(to).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error('Invalid interval');
  const states = {};
  const ranges = [];
  let partialUnits = false;
  for (const segment of segments) {
    const a = new Date(segment.start).getTime(), b = new Date(segment.end).getTime();
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) continue;
    const left = Math.max(a, start), right = Math.min(b, end);
    if (right <= left) continue;
    const state = segment.state || 'UNKNOWN';
    const item = states[state] || (states[state] = { seconds: 0, units: 0 });
    item.seconds += (right - left) / 1000;
    if (left === a && right === b) item.units += Number(segment.units) || 0;
    else if (state === 'RUNNING' || state === 'GAP') {
      // The duration can be clipped exactly, but the count cannot.
      item.partialUnits = true;
      partialUnits = true;
    }
    ranges.push([left, right]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  let covered = 0, last = start, overlap = 0;
  for (const [a, b] of ranges) {
    overlap += Math.max(0, Math.min(last, b) - a);
    covered += Math.max(0, b - Math.max(a, last));
    last = Math.max(last, b);
  }
  return { from: new Date(start), to: new Date(end), states, coveredSeconds: covered / 1000,
    missingSeconds: (end - start - covered) / 1000, overlapSeconds: overlap / 1000,
    unitsComplete: !states.UNKNOWN && !partialUnits && overlap === 0 && covered === end - start, partialUnits };
}

module.exports = { summarizeSegments };
