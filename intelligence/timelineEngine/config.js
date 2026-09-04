'use strict';

const DEFAULT_CONFIG = Object.freeze({
  enabled: false,
  mode: 'polling',
  pollIntervalMs: 10000,
  windowSizeSec: 60
});

function getConfig(overrides = {}) {
  return Object.freeze({ ...DEFAULT_CONFIG, ...overrides });
}

module.exports = {
  DEFAULT_CONFIG,
  getConfig
};
