'use strict';

// Pure functions: turn two consecutive readings of one counter into a state
// interval, and cut that interval at slot boundaries.

const STATES = Object.freeze({
  RUNNING: 'RUNNING',
  STOPPED: 'STOPPED',
  // Counter moved across a reporting gap: output is exact, but how much of the
  // gap was running is not known. Kept apart so speeds come from RUNNING only.
  GAP: 'GAP',
  UNKNOWN: 'UNKNOWN'
});

// No per-reading speed is kept. dbwriterAWS stamps each reading with its arrival
// time at the server (`idTime = new Date()`), not the device's sample time, so a
// late packet followed by an on-time one gives an 11 s interval holding 20 s of
// counts (217/min on a 120/min line). Speed is taken over whole segments only:
// units / durationSec of RUNNING time.

function readCounter(reading, counterKey) {
  if (!reading || !Array.isArray(reading.reads)) return null;
  const read = reading.reads.find((item) => item && item.k === counterKey);
  if (!read || read.v === null || read.v === undefined || read.v === '') return null;
  const value = Number(read.v);
  return Number.isFinite(value) ? value : null;
}

function readingTime(reading) {
  if (!reading) return null;
  const value = reading.idTime instanceof Date ? reading.idTime : new Date(reading.idTime);
  return Number.isFinite(value.getTime()) ? value : null;
}

// A stop is any time the line did not move: a flat counter is STOPPED however
// long the interval is. A moving counter is RUNNING, or GAP when the interval is
// longer than maxGapSec. A missing value or a counter going back is UNKNOWN.
function classifyInterval({ prev, cur, counterKey, maxGapSec }) {
  const start = readingTime(prev);
  const end = readingTime(cur);
  if (!start || !end) return null;
  const durationSec = (end.getTime() - start.getTime()) / 1000;
  if (!(durationSec > 0)) return null;

  const before = readCounter(prev, counterKey);
  const after = readCounter(cur, counterKey);
  const gap = durationSec > maxGapSec;
  const interval = {
    start,
    end,
    durationSec,
    units: 0,
    state: STATES.UNKNOWN,
    gap,
    reset: false,
    missingValue: false
  };

  if (before === null || after === null) {
    interval.missingValue = true;
    return interval;
  }
  const delta = after - before;
  if (delta < 0) {
    interval.reset = true;
    return interval;
  }
  interval.units = delta;
  if (delta === 0) interval.state = STATES.STOPPED;
  else interval.state = gap ? STATES.GAP : STATES.RUNNING;
  return interval;
}

function slotStart(timeMs, slotSec) {
  const size = slotSec * 1000;
  return Math.floor(timeMs / size) * size;
}

// Splits an interval at slot boundaries. Units are shared in proportion to time,
// as whole units, with the remainder on the last piece so the sum stays exact.
function splitBySlot(interval, slotSec) {
  const startMs = interval.start.getTime();
  const endMs = interval.end.getTime();
  const totalMs = endMs - startMs;
  const pieces = [];
  let cursor = startMs;
  let allocated = 0;
  while (cursor < endMs) {
    const slot = slotStart(cursor, slotSec);
    const pieceEnd = Math.min(endMs, slot + slotSec * 1000);
    const last = pieceEnd === endMs;
    const share = last
      ? interval.units - allocated
      : Math.floor((interval.units * (pieceEnd - startMs)) / totalMs) - allocated;
    allocated += share;
    const durationSec = (pieceEnd - cursor) / 1000;
    pieces.push({
      slot: new Date(slot),
      start: new Date(cursor),
      end: new Date(pieceEnd),
      durationSec,
      units: share,
      gapSec: interval.gap ? durationSec : 0,
      last
    });
    cursor = pieceEnd;
  }
  return pieces;
}

module.exports = {
  STATES,
  readCounter,
  readingTime,
  classifyInterval,
  slotStart,
  splitBySlot
};
