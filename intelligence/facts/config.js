'use strict';

// Settings for the real-time fact layer. Every value can be overridden by the
// caller (the service passes the env-derived ones); nothing here reads env.
const FACT_DEFAULTS = Object.freeze({
  // Segments never cross a slot boundary, which keeps a speed profile at this
  // resolution without storing one row per reading.
  slotSec: 300,
  // A reading interval longer than this is a gap: units are exact, timing within
  // the gap is not, and no sample speed is taken from it.
  maxGapSec: 90,
  // Measured stops shorter than this are micro-stops (the Stops page uses 3 min).
  microStopSec: 180,
  // An order snapshot older than this no longer counts as the line's current order.
  orderStaleSec: 1800,
  // Readings read per device per pass.
  readBatch: 50,
  // Safety-net timer: marks every device for a read even without a socket notice.
  timerMs: 15000,
  // Bounded queue for order and stop taps.
  queueMax: 1000,
  // Consecutive failures that open the circuit breaker, and how long it stays open.
  breakerThreshold: 20,
  breakerCooldownMs: 10 * 60 * 1000,
  // Minimum time between two breaker alerts.
  alertIntervalMs: 60 * 60 * 1000,
  // Runtime kill switch in kv_store: value "false" stops the engine.
  killSwitchKey: 'intelligence:enabled',
  killSwitchRefreshMs: 30000,
  // Upper bound for any single read the engine makes.
  queryMaxTimeMs: 2000
});

function getFactConfig(overrides = {}) {
  const config = { ...FACT_DEFAULTS };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined || value === null) continue;
    if (typeof FACT_DEFAULTS[key] === 'number') {
      const number = Number(value);
      if (Number.isFinite(number) && number > 0) config[key] = number;
    } else {
      config[key] = value;
    }
  }
  return Object.freeze(config);
}

module.exports = {
  FACT_DEFAULTS,
  getFactConfig
};
