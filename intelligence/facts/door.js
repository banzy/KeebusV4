'use strict';

// The only entry point from the server into the fact engine. It guarantees that
// a caller (a route, a socket handler) can never be slowed down or broken:
//
// - every public method returns synchronously and never throws;
// - order and stop records wait in a bounded queue; a full queue drops and counts;
// - reading notices only mark a source collection, so they cannot pile up;
// - one task runs at a time, yielding to the event loop between tasks;
// - consecutive failures open a circuit breaker that pauses the engine, alerts,
//   and retries once after a cool-down;
// - a kill switch in kv_store stops the engine without a restart.

const { getFactConfig } = require('./config');

function nextTick() {
  return new Promise((resolve) => setImmediate(resolve));
}

function createDoor({
  enabled = false,
  config,
  getDb,
  createEngine,
  readKillSwitch = async () => null,
  alert = () => {},
  logger = console,
  clock = () => Date.now(),
  timers = { setInterval, clearInterval }
} = {}) {
  const cfg = config || getFactConfig();
  const queue = [];
  const dirty = new Set();
  const intervals = [];
  let engine = null;
  let started = false;
  let starting = false;
  let pumping = false;
  let killed = false;
  let lastAlertAt = null;
  const breaker = { state: 'closed', failures: 0, openedAt: 0, opens: 0 };
  const stats = {
    accepted: 0,
    dropped: 0,
    ignoredWhileOff: 0,
    processed: 0,
    failed: 0,
    lastError: null,
    lastErrorAt: null,
    lastProcessedAt: null
  };

  const active = () => enabled && started && !killed && Boolean(engine);

  function safeLog(level, ...args) {
    try {
      if (logger && typeof logger[level] === 'function') logger[level](...args);
    } catch (error) {
      // logging must never break the caller
    }
  }

  function raiseAlert(message) {
    const at = clock();
    if (lastAlertAt !== null && at - lastAlertAt < cfg.alertIntervalMs) return;
    lastAlertAt = at;
    try {
      Promise.resolve(alert(message)).catch(() => {});
    } catch (error) {
      // alerting must never break the engine either
    }
  }

  function recordFailure(error) {
    stats.failed += 1;
    stats.lastError = error && error.message ? error.message : String(error);
    stats.lastErrorAt = new Date(clock());
    breaker.failures += 1;
    if (breaker.state === 'half-open' || breaker.failures >= cfg.breakerThreshold) {
      breaker.state = 'open';
      breaker.openedAt = clock();
      breaker.opens += 1;
      safeLog('error', `Intelligence paused after ${breaker.failures} failures: ${stats.lastError}`);
      raiseAlert(`Keebus intelligence paused after repeated errors: ${stats.lastError}`);
    }
  }

  function recordSuccess() {
    stats.processed += 1;
    stats.lastProcessedAt = new Date(clock());
    breaker.failures = 0;
    if (breaker.state === 'half-open') breaker.state = 'closed';
  }

  function nextTask() {
    if (queue.length) return queue.shift();
    const name = dirty.values().next().value;
    if (name === undefined) return null;
    dirty.delete(name);
    return { type: 'collection', name };
  }

  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      while (active() && breaker.state !== 'open') {
        const task = nextTask();
        if (!task) break;
        try {
          const result = await engine.handle(task);
          recordSuccess();
          if (task.type === 'collection' && result && result.more) dirty.add(task.name);
        } catch (error) {
          recordFailure(error);
        }
        await nextTick();
      }
    } finally {
      pumping = false;
    }
  }

  function schedulePump() {
    if (pumping) return;
    setImmediate(() => {
      pump().catch((error) => safeLog('error', 'Intelligence pump failed:', error && error.message));
    });
  }

  async function refreshKillSwitch() {
    try {
      const value = await readKillSwitch(cfg.killSwitchKey);
      const nowKilled = value === false || value === 'false' || value === '0' || value === 'off';
      if (nowKilled && !killed) {
        queue.length = 0;
        dirty.clear();
        safeLog('warn', 'Intelligence stopped by kill switch');
      }
      if (!nowKilled && killed) safeLog('log', 'Intelligence resumed by kill switch');
      killed = nowKilled;
    } catch (error) {
      // an unreadable switch keeps the current state
    }
  }

  function tick() {
    try {
      if (!active()) return;
      if (breaker.state === 'open') {
        if (clock() - breaker.openedAt < cfg.breakerCooldownMs) return;
        breaker.state = 'half-open';
      }
      for (const name of engine.followedCollections()) dirty.add(name);
      schedulePump();
    } catch (error) {
      safeLog('error', 'Intelligence tick failed:', error && error.message);
    }
  }

  async function start() {
    if (!enabled || started || starting) return false;
    starting = true;
    try {
      const db = getDb();
      if (!db) {
        safeLog('warn', 'Intelligence not started: database unavailable');
        return false;
      }
      const candidate = createEngine(db);
      await candidate.init();
      engine = candidate;
      await refreshKillSwitch();
      started = true;
      intervals.push(timers.setInterval(tick, cfg.timerMs));
      intervals.push(timers.setInterval(() => { refreshKillSwitch(); }, cfg.killSwitchRefreshMs));
      for (const handle of intervals) {
        if (handle && typeof handle.unref === 'function') handle.unref();
      }
      tick();
      safeLog('log', 'Intelligence fact engine started');
      return true;
    } catch (error) {
      recordFailure(error);
      safeLog('error', 'Intelligence start failed:', error && error.message);
      return false;
    } finally {
      starting = false;
    }
  }

  function stop() {
    for (const handle of intervals.splice(0)) {
      try { timers.clearInterval(handle); } catch (error) { /* ignore */ }
    }
    started = false;
  }

  function notifyReading(deviceId) {
    try {
      if (!active()) return;
      const name = engine.collectionForDevice(deviceId);
      if (!name) return;
      dirty.add(name);
      if (breaker.state !== 'open') schedulePump();
    } catch (error) {
      // never reaches the socket handler
    }
  }

  function submit(type, record) {
    try {
      if (!active()) {
        stats.ignoredWhileOff += 1;
        return false;
      }
      if (!record || typeof record !== 'object') return false;
      if (queue.length >= cfg.queueMax) {
        stats.dropped += 1;
        return false;
      }
      queue.push({ type, record: { ...record } });
      stats.accepted += 1;
      if (breaker.state !== 'open') schedulePump();
      return true;
    } catch (error) {
      return false;
    }
  }

  function status() {
    let engineStats = null;
    try {
      engineStats = engine ? engine.stats() : null;
    } catch (error) {
      engineStats = null;
    }
    return {
      enabled,
      started,
      killed,
      active: active(),
      breaker: { ...breaker },
      queueDepth: queue.length,
      pendingCollections: [...dirty],
      ...stats,
      engine: engineStats
    };
  }

  return {
    start,
    stop,
    tick,
    pump,
    notifyReading,
    submitOrder: (record) => submit('order', record),
    submitStop: (record) => submit('stop', record),
    submitStopTypes: (record) => submit('stopTypes', record),
    status,
    refreshKillSwitch
  };
}

module.exports = {
  createDoor
};
