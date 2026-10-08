'use strict';

const DEFAULT_MAX_GAP_SECONDS = 90;

function asFiniteNumber(value) {
  if (value === null || value === undefined || (typeof value === 'string' && !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getReadValue(reading, counterKey) {
  if (!reading || !Array.isArray(reading.reads)) return null;

  const read = reading.reads.find((item) => item && item.k === counterKey);
  return read ? asFiniteNumber(read.v) : null;
}

function getTimestamp(reading) {
  if (!reading) return null;

  const value = reading.idTime || reading.eventTime || reading.timestamp;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function calculateSpeedFromReadings({
  previousReading,
  currentReading,
  counterKey,
  unitMultiplier = 1,
  maxGapSeconds = DEFAULT_MAX_GAP_SECONDS
} = {}) {
  const qualityFlags = [];
  const currentValue = getReadValue(currentReading, counterKey);
  const multiplier = asFiniteNumber(unitMultiplier) || 1;
  const maxGap = asFiniteNumber(maxGapSeconds) || DEFAULT_MAX_GAP_SECONDS;

  if (currentValue === null) qualityFlags.push('INVALID_COUNTER');

  const baseResult = {
    counterValue: currentValue,
    counterDelta: null,
    secondsDelta: null,
    speedPerMinute: null,
    running: false,
    qualityFlags
  };

  if (!previousReading) {
    qualityFlags.push('MISSING_PREVIOUS');
    return baseResult;
  }

  const previousValue = getReadValue(previousReading, counterKey);
  if (previousValue === null) qualityFlags.push('INVALID_COUNTER');

  const previousTimestamp = getTimestamp(previousReading);
  const currentTimestamp = getTimestamp(currentReading);
  if (previousTimestamp === null || currentTimestamp === null) {
    qualityFlags.push('INVALID_TIMESTAMP');
    return baseResult;
  }

  const secondsDelta = (currentTimestamp - previousTimestamp) / 1000;
  if (secondsDelta <= 0) {
    qualityFlags.push(secondsDelta === 0 ? 'ZERO_TIME_DELTA' : 'INVALID_TIMESTAMP');
    return baseResult;
  }

  baseResult.secondsDelta = secondsDelta;
  if (secondsDelta > maxGap) qualityFlags.push('DATA_GAP');

  if (previousValue === null || currentValue === null) return baseResult;

  const rawDelta = currentValue - previousValue;
  if (rawDelta < 0) {
    qualityFlags.push('NEGATIVE_DELTA', 'COUNTER_RESET');
  }
  if (qualityFlags.length) return baseResult;

  baseResult.counterDelta = rawDelta * multiplier;
  baseResult.speedPerMinute = (baseResult.counterDelta * 60) / secondsDelta;
  baseResult.running = baseResult.counterDelta > 0;
  return baseResult;
}

module.exports = {
  DEFAULT_MAX_GAP_SECONDS,
  calculateSpeedFromReadings
};
