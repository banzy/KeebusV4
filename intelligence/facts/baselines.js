'use strict';

const round = value => Math.round(value * 10) / 10;

// Descriptive historical comparison, not a statistical anomaly detector.
function buildBaseline(current, references) {
  const duration = row => +new Date(row.to) - +new Date(row.from);
  const seen = new Set();
  const periods = references.filter(row => {
    const key = `${row.from}|${row.to}`;
    if (row.line !== current.line || duration(row) !== duration(current) ||
        +new Date(row.to) > +new Date(current.from) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => +new Date(a.from) - +new Date(b.from));
  // Overlapping periods would count some observations twice.
  const independent = periods.filter((row, i) => !i || +new Date(row.from) >= +new Date(periods[i - 1].to));
  const complete = row => row.coverage.segmentCount > 0 && row.coverage.missingSeconds === 0 && row.coverage.overlapSeconds === 0;
  const metrics = {};
  for (const name of ['recordedUnits', 'runningMinutes', 'stoppedMinutes', 'runningUnitsPerMinute']) {
    const usable = row => complete(row) && Number.isFinite(row.metrics[name]) &&
      (name !== 'recordedUnits' || row.coverage.unitsComplete);
    const rows = independent.filter(usable);
    const values = rows.map(row => row.metrics[name]).sort((a, b) => a - b);
    const enough = values.length >= 3;
    const middle = Math.floor(values.length / 2);
    const median = enough ? (values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2) : null;
    const value = usable(current) ? current.metrics[name] : null;
    metrics[name] = { samples: values.length, current: value, median: median === null ? null : round(median),
      min: enough ? values[0] : null, max: enough ? values[values.length - 1] : null,
      delta: enough && value !== null ? round(value - median) : null,
      percentChange: enough && value !== null && median !== 0 ? round((value - median) * 100 / median) : null,
      periods: rows.map(({ from, to }) => ({ from, to })) };
  }
  return { line: current.line, from: current.from, to: current.to, metrics,
    limitation: 'Descriptive comparison of selected equal-duration periods. At least three usable periods are required. Product mix, shifts, maintenance and working-day schedules are not controlled. This does not establish normal performance or causality.' };
}

module.exports = { buildBaseline };
