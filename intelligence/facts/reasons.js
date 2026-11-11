'use strict';

// Pure functions for operator stop reports and their attachment to measured stops.

function epochToDate(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  const date = new Date(number < 1e12 ? number * 1000 : number);
  return Number.isFinite(date.getTime()) ? date : null;
}

function textOrNull(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

// A report is keyed like the source record (line, from, to), so the order and
// SAP taps for the same stop update one row.
function normalizeStopReport(record, now = new Date()) {
  if (!record || typeof record !== 'object') return null;
  const line = textOrNull(record.line);
  const start = epochToDate(record.from);
  const end = epochToDate(record.to);
  if (!line || !start || !end || end <= start) return null;

  const unit = Array.isArray(record.unit) ? record.unit[0] : record.unit;
  const reportedAt = epochToDate(record.time) || now;
  return {
    _id: `${line}|${Math.round(start.getTime() / 1000)}|${Math.round(end.getTime() / 1000)}`,
    line,
    deviceId: textOrNull(unit),
    start,
    end,
    durationSec: (end.getTime() - start.getTime()) / 1000,
    category: textOrNull(record.category),
    subcat: textOrNull(record.subcat),
    msg: textOrNull(record.msg),
    reportedAt,
    sapStatus: textOrNull(record.sapStatus),
    autoReported: Boolean(record.stopblock && record.stopblock.auto_reported)
  };
}

// SAP stop types for one line, as /SAP_tipos_inc returns them:
// [{ grupo, grund: 'IL46', grdtx: 'IL46-Ajustes etiquetadora' }, ...]
function normalizeStopTypes(line, types, now = new Date()) {
  const lineName = textOrNull(line);
  if (!lineName || !Array.isArray(types)) return [];
  const codes = new Map();
  for (const type of types) {
    const code = type && textOrNull(type.grund);
    if (!code) continue;
    const label = textOrNull(type.grdtx);
    const text = label && label.includes('-') ? textOrNull(label.slice(label.indexOf('-') + 1)) : label;
    codes.set(code, {
      _id: `${lineName}|${code}`,
      line: lineName,
      code,
      group: textOrNull(type.grupo),
      text,
      label,
      seenAt: now
    });
  }
  return [...codes.values()];
}

function overlapMs(aStart, aEnd, bStart, bEnd) {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

// Total length of a set of [start, end] ranges, counting overlaps once.
function unionMs(ranges) {
  const sorted = ranges.filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
  let total = 0;
  let current = null;
  for (const [s, e] of sorted) {
    if (!current || s > current[1]) {
      if (current) total += current[1] - current[0];
      current = [s, e];
    } else if (e > current[1]) {
      current[1] = e;
    }
  }
  if (current) total += current[1] - current[0];
  return total;
}

// Reports that overlap each other are not summed: explained time is the union of
// their overlaps with the stop, and each reason's time is the union of its own.
function reasonsForStop(stop, reports) {
  const stopStart = new Date(stop.start).getTime();
  const stopEnd = new Date(stop.end).getTime();
  const byReason = new Map();
  const allRanges = [];

  for (const report of reports) {
    const rStart = new Date(report.start).getTime();
    const rEnd = new Date(report.end).getTime();
    if (overlapMs(stopStart, stopEnd, rStart, rEnd) <= 0) continue;
    const range = [Math.max(stopStart, rStart), Math.min(stopEnd, rEnd)];
    allRanges.push(range);
    const key = `${report.category || ''}|${report.subcat || ''}`;
    if (!byReason.has(key)) {
      byReason.set(key, {
        category: report.category || null,
        subcat: report.subcat || null,
        ranges: [],
        msgs: new Set(),
        reportIds: []
      });
    }
    const entry = byReason.get(key);
    entry.ranges.push(range);
    if (report.msg) entry.msgs.add(report.msg);
    entry.reportIds.push(report._id);
  }

  const reasons = [...byReason.values()]
    .map((entry) => ({
      category: entry.category,
      subcat: entry.subcat,
      overlapSec: unionMs(entry.ranges) / 1000,
      msgs: [...entry.msgs],
      reportIds: entry.reportIds
    }))
    .sort((a, b) => b.overlapSec - a.overlapSec);
  const explainedSec = unionMs(allRanges) / 1000;
  const durationSec = Math.max(0, (stopEnd - stopStart) / 1000);
  return {
    reasons,
    explainedSec,
    coverage: durationSec > 0 ? Math.min(1, explainedSec / durationSec) : 0,
    primaryReason: reasons.length ? reasons[0].subcat : null
  };
}

module.exports = {
  epochToDate,
  normalizeStopReport,
  normalizeStopTypes,
  unionMs,
  reasonsForStop
};
