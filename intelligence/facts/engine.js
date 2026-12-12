'use strict';

// Real-time fact engine. It writes only the intel_* collections and reads the
// source collections only forward from a stored position, never by scanning.
//
// Exactly-once: every write that adds to a row is conditional on the row's
// `lastRawId` being the previous reading, and new rows are upserts on a
// deterministic id. Replaying a reading after a crash therefore changes nothing.

const { DEVICE_METADATA } = require('../deviceMetadata');
const { FACT_COLLECTIONS, ensureFactSchema } = require('./collections');
const { STATES, classifyInterval, splitBySlot, readingTime } = require('./segments');
const { normalizeStopReport, normalizeStopTypes, reasonsForStop } = require('./reasons');
const { normalizeOrderSnapshot } = require('./orders');
const { getFactConfig } = require('./config');

const { SEGMENTS, STOPS, STOP_REPORTS, ORDER_RUNS, STOP_CODES, CHECKPOINTS } = FACT_COLLECTIONS;

function idText(value) {
  return value === undefined || value === null ? null : String(value);
}

function sameId(a, b) {
  const left = idText(a);
  return left !== null && left === idText(b);
}

// ObjectId hex strings have a fixed length, so text order is creation order.
function idAfter(a, b) {
  return idText(a) > idText(b);
}

function rawCollectionName(deviceId) {
  return `kvalues_${String(deviceId).substring(2, 5)}`;
}

function withoutEmpty(fields) {
  const result = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== null && value !== undefined) result[key] = value;
  }
  return result;
}

function pickSegment(doc) {
  return {
    _id: doc._id,
    slot: new Date(doc.slot).getTime(),
    state: doc.state,
    orderRef: doc.orderRef,
    orderStatus: doc.orderStatus,
    end: new Date(doc.end).getTime(),
    lastRawId: doc.lastRawId
  };
}

function pickStop(doc) {
  return {
    _id: doc._id,
    end: new Date(doc.end).getTime(),
    durationSec: doc.durationSec,
    lastRawId: doc.lastRawId
  };
}

function createFactEngine({ db, config, mappings = DEVICE_METADATA, now = () => new Date() } = {}) {
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }
  const cfg = config || getFactConfig();
  const enabledMappings = mappings.filter((mapping) => mapping.enabled);
  const mappingsByDevice = new Map();
  for (const mapping of enabledMappings) {
    if (!mappingsByDevice.has(mapping.deviceId)) mappingsByDevice.set(mapping.deviceId, []);
    mappingsByDevice.get(mapping.deviceId).push(mapping);
  }
  const followed = [...new Set([...mappingsByDevice.keys()].map(rawCollectionName))];

  const lines = new Map();
  const orders = new Map();
  const deviceCheckpoints = new Map();
  const cursors = new Map();
  const stats = {
    readings: 0,
    outOfOrder: 0,
    alreadyApplied: 0,
    segmentsCreated: 0,
    segmentsExtended: 0,
    stopsOpened: 0,
    stopsClosed: 0,
    reports: 0,
    orders: 0,
    stopCodes: 0,
    skipped: 0
  };

  const col = (name) => db.collection(name);
  const timeLimit = () => cfg.queryMaxTimeMs;

  async function init() {
    await ensureFactSchema(db);
    for (const line of new Set(enabledMappings.map((mapping) => mapping.line))) {
      const run = await col(ORDER_RUNS).find({ line }).sort({ lastSeen: -1 }).limit(1)
        .maxTimeMS(timeLimit()).next();
      if (run) orders.set(line, { orderRef: run.orderRef, status: run.status || null, seenAt: run.lastSeen });
    }
  }

  async function lineState(line) {
    if (lines.has(line)) return lines.get(line);
    const [segment, stop] = await Promise.all([
      col(SEGMENTS).find({ line }).sort({ start: -1 }).limit(1).maxTimeMS(timeLimit()).next(),
      col(STOPS).find({ line, open: true }).sort({ start: -1 }).limit(1).maxTimeMS(timeLimit()).next()
    ]);
    const state = {
      segment: segment ? pickSegment(segment) : null,
      stop: stop ? pickStop(stop) : null
    };
    lines.set(line, state);
    return state;
  }

  function currentOrder(line, at) {
    const order = orders.get(line);
    if (!order || !order.seenAt) return { orderRef: null, orderStatus: null };
    const ageSec = Math.abs(at.getTime() - new Date(order.seenAt).getTime()) / 1000;
    if (ageSec > cfg.orderStaleSec) return { orderRef: null, orderStatus: null };
    return { orderRef: order.orderRef, orderStatus: order.status };
  }

  async function writeSegments(mapping, deviceId, interval, prevId, curId) {
    const state = await lineState(mapping.line);
    const pieces = splitBySlot(interval, cfg.slotSec);
    const order = currentOrder(mapping.line, interval.start);
    const time = now();

    for (let index = 0; index < pieces.length; index += 1) {
      const piece = pieces[index];
      const samples = piece.last ? 1 : 0;
      const resets = piece.last && interval.reset ? 1 : 0;
      const open = state.segment;
      // A reading may have committed only its first slot before a crash.
      // Skip committed pieces, not the whole reading.
      if (open && sameId(open.lastRawId, curId) && open.end >= piece.end.getTime()) continue;
      const extendable = index === 0 && open &&
        open.slot === piece.slot.getTime() &&
        open.state === interval.state &&
        open.orderRef === order.orderRef &&
        open.orderStatus === order.orderStatus &&
        open.end === piece.start.getTime() &&
        sameId(open.lastRawId, prevId);

      if (extendable) {
        const update = {
          $set: { end: piece.end, lastRawId: curId, updatedAt: time },
          $inc: {
            durationSec: piece.durationSec,
            units: piece.units,
            samples,
            gapSec: piece.gapSec,
            resets
          }
        };
        const result = await col(SEGMENTS).updateOne({ _id: open._id, lastRawId: prevId }, update);
        if (result.matchedCount === 1) {
          state.segment = { ...open, end: piece.end.getTime(), lastRawId: curId };
          stats.segmentsExtended += 1;
          continue;
        }
        const stored = await col(SEGMENTS).findOne({ _id: open._id });
        if (stored && sameId(stored.lastRawId, curId)) {
          state.segment = pickSegment(stored);
          stats.alreadyApplied += 1;
          return;
        }
      }

      const id = `${mapping.line}|${piece.start.toISOString()}`;
      await col(SEGMENTS).updateOne(
        { _id: id },
        {
          $setOnInsert: {
            line: mapping.line,
            deviceId,
            counterKey: mapping.counterKey,
            slot: piece.slot,
            state: interval.state,
            start: piece.start,
            end: piece.end,
            durationSec: piece.durationSec,
            units: piece.units,
            samples,
            gapSec: piece.gapSec,
            resets,
            orderRef: order.orderRef,
            orderStatus: order.orderStatus,
            firstRawId: prevId,
            lastRawId: curId,
            createdAt: time,
            updatedAt: time
          }
        },
        { upsert: true }
      );
      state.segment = {
        _id: id,
        slot: piece.slot.getTime(),
        state: interval.state,
        orderRef: order.orderRef,
        orderStatus: order.orderStatus,
        end: piece.end.getTime(),
        lastRawId: curId
      };
      stats.segmentsCreated += 1;
    }
  }

  async function refreshStopReasons(stopId) {
    const stop = await col(STOPS).findOne({ _id: stopId });
    if (!stop) return null;
    const reports = await col(STOP_REPORTS)
      .find({ line: stop.line, start: { $lt: stop.end }, end: { $gt: stop.start } })
      .maxTimeMS(timeLimit())
      .toArray();
    const result = reasonsForStop(stop, reports);
    const codeIds = result.reasons.filter((r) => r.subcat).map((r) => `${stop.line}|${r.subcat}`);
    if (codeIds.length) {
      const codes = await col(STOP_CODES).find({ _id: { $in: codeIds } }).maxTimeMS(timeLimit()).toArray();
      const textByCode = new Map(codes.map((code) => [code.code, code.text]));
      for (const reason of result.reasons) reason.text = textByCode.get(reason.subcat) || null;
    }
    await col(STOPS).updateOne(
      { _id: stopId },
      {
        $set: {
          reasons: result.reasons,
          explainedSec: result.explainedSec,
          coverage: result.coverage,
          primaryReason: result.primaryReason,
          updatedAt: now()
        }
      }
    );
    return result;
  }

  async function closeStop(state) {
    const open = state.stop;
    state.stop = null;
    if (!open) return;
    const kind = open.durationSec < cfg.microStopSec ? 'micro' : 'stop';
    await col(STOPS).updateOne(
      { _id: open._id, open: true },
      { $set: { open: false, kind, updatedAt: now() } }
    );
    await refreshStopReasons(open._id);
    stats.stopsClosed += 1;
  }

  async function writeStop(line, deviceId, interval, prevId, curId) {
    const state = await lineState(line);
    const open = state.stop;

    // Written by this reading before a crash, segment not yet: nothing to do.
    if (open && sameId(open.lastRawId, curId)) {
      stats.alreadyApplied += 1;
      return;
    }

    if (interval.state !== STATES.STOPPED) {
      await closeStop(state);
      return;
    }

    if (open && open.end === interval.start.getTime() && sameId(open.lastRawId, prevId)) {
      const result = await col(STOPS).updateOne(
        { _id: open._id, lastRawId: prevId },
        {
          $set: { end: interval.end, lastRawId: curId, updatedAt: now() },
          $inc: {
            durationSec: interval.durationSec,
            gapSec: interval.gap ? interval.durationSec : 0
          }
        }
      );
      if (result.matchedCount === 1) {
        state.stop = {
          ...open,
          end: interval.end.getTime(),
          durationSec: open.durationSec + interval.durationSec,
          lastRawId: curId
        };
        return;
      }
      const stored = await col(STOPS).findOne({ _id: open._id });
      if (stored && sameId(stored.lastRawId, curId)) {
        state.stop = stored.open ? pickStop(stored) : null;
        stats.alreadyApplied += 1;
        return;
      }
    }

    // An open stop that does not continue here is closed before a new one starts.
    await closeStop(state);
    const order = currentOrder(line, interval.start);
    const time = now();
    const id = `${line}|${interval.start.toISOString()}`;
    await col(STOPS).updateOne(
      { _id: id },
      {
        $setOnInsert: {
          line,
          deviceId,
          start: interval.start,
          end: interval.end,
          durationSec: interval.durationSec,
          gapSec: interval.gap ? interval.durationSec : 0,
          open: true,
          kind: null,
          orderRef: order.orderRef,
          orderStatus: order.orderStatus,
          reasons: [],
          explainedSec: 0,
          coverage: 0,
          primaryReason: null,
          firstRawId: prevId,
          lastRawId: curId,
          createdAt: time,
          updatedAt: time
        }
      },
      { upsert: true }
    );
    state.stop = {
      _id: id,
      end: interval.end.getTime(),
      durationSec: interval.durationSec,
      lastRawId: curId
    };
    stats.stopsOpened += 1;
  }

  async function deviceCheckpoint(deviceId) {
    if (deviceCheckpoints.has(deviceId)) return deviceCheckpoints.get(deviceId);
    const stored = await col(CHECKPOINTS).findOne({ _id: `device:${deviceId}` });
    const checkpoint = stored ? {
      lastRawId: stored.lastRawId,
      seenRawId: stored.seenRawId || stored.lastRawId,
      lastTime: stored.lastTime,
      lastReads: stored.lastReads || []
    } : null;
    if (checkpoint) deviceCheckpoints.set(deviceId, checkpoint);
    return checkpoint;
  }

  async function saveDeviceCheckpoint(deviceId, checkpoint, persist) {
    deviceCheckpoints.set(deviceId, checkpoint);
    if (!persist) return;
    await col(CHECKPOINTS).updateOne(
      { _id: `device:${deviceId}` },
      { $set: { ...checkpoint, updatedAt: now() } },
      { upsert: true }
    );
  }

  // Applies one raw reading. `persist: false` keeps checkpoints in memory only,
  // which is how the replay tool runs without touching live positions.
  async function applyRawReading(deviceId, doc, { persist = true } = {}) {
    const deviceMappings = mappingsByDevice.get(String(deviceId));
    if (!deviceMappings || !doc) return { status: 'skipped' };
    const time = readingTime(doc);
    if (!time) {
      stats.skipped += 1;
      return { status: 'skipped' };
    }

    const checkpoint = await deviceCheckpoint(deviceId);
    if (!checkpoint) {
      await saveDeviceCheckpoint(deviceId, {
        lastRawId: doc._id,
        seenRawId: doc._id,
        lastTime: time,
        lastReads: doc.reads || []
      }, persist);
      return { status: 'started' };
    }
    if (checkpoint.seenRawId && !idAfter(doc._id, checkpoint.seenRawId)) {
      stats.alreadyApplied += 1;
      return { status: 'already-applied' };
    }
    if (time <= new Date(checkpoint.lastTime)) {
      stats.outOfOrder += 1;
      await saveDeviceCheckpoint(deviceId, { ...checkpoint, seenRawId: doc._id }, persist);
      return { status: 'out-of-order' };
    }

    const prev = { _id: checkpoint.lastRawId, idTime: checkpoint.lastTime, reads: checkpoint.lastReads };
    for (const mapping of deviceMappings) {
      const interval = classifyInterval({
        prev,
        cur: doc,
        counterKey: mapping.counterKey,
        maxGapSec: cfg.maxGapSec
      });
      if (!interval) continue;
      // The newest segment of a line is its high-water mark: a reading at or
      // before it was already applied (checkpoint behind after a crash).
      const state = await lineState(mapping.line);
      if (state.segment && state.segment.lastRawId && !idAfter(doc._id, state.segment.lastRawId) &&
          (!sameId(doc._id, state.segment.lastRawId) || state.segment.end >= time.getTime())) {
        stats.alreadyApplied += 1;
        continue;
      }
      // Stop first, segment last, so the high-water mark moves only when both are written.
      await writeStop(mapping.line, String(deviceId), interval, prev._id, doc._id);
      await writeSegments(mapping, String(deviceId), interval, prev._id, doc._id);
    }
    await saveDeviceCheckpoint(deviceId, {
      lastRawId: doc._id,
      seenRawId: doc._id,
      lastTime: time,
      lastReads: doc.reads || []
    }, persist);
    stats.readings += 1;
    return { status: 'processed' };
  }

  // Reads new documents of one source collection after the stored position. On
  // first use the position is set to the newest document: collection starts now.
  async function followCollection(name) {
    let cursor = cursors.get(name);
    if (!cursor) {
      const stored = await col(CHECKPOINTS).findOne({ _id: `cursor:${name}` });
      cursor = stored ? stored.lastRawId : null;
    }
    const raw = col(name);
    if (!cursor) {
      const latest = await raw.find({}, { projection: { _id: 1 } }).sort({ _id: -1 }).limit(1)
        .maxTimeMS(timeLimit()).next();
      if (!latest) return { read: 0, more: false };
      await col(CHECKPOINTS).updateOne(
        { _id: `cursor:${name}` },
        { $set: { lastRawId: latest._id, updatedAt: now() } },
        { upsert: true }
      );
      cursors.set(name, latest._id);
      return { read: 0, more: false, started: true };
    }

    const docs = await raw.find({ _id: { $gt: cursor } }).sort({ _id: 1 }).limit(cfg.readBatch)
      .maxTimeMS(timeLimit()).toArray();
    for (const doc of docs) {
      if (doc.idDevice !== undefined && mappingsByDevice.has(String(doc.idDevice))) {
        await applyRawReading(String(doc.idDevice), doc, { persist: true });
      }
    }
    if (docs.length) {
      const last = docs[docs.length - 1]._id;
      await col(CHECKPOINTS).updateOne(
        { _id: `cursor:${name}` },
        { $set: { lastRawId: last, updatedAt: now() } },
        { upsert: true }
      );
      cursors.set(name, last);
    }
    return { read: docs.length, more: docs.length === cfg.readBatch };
  }

  async function applyReport(record) {
    const report = normalizeStopReport(record, now());
    if (!report) {
      stats.skipped += 1;
      return { status: 'skipped' };
    }
    const { _id, ...fields } = report;
    const time = now();
    await col(STOP_REPORTS).updateOne(
      { _id },
      { $set: { ...withoutEmpty(fields), updatedAt: time }, $setOnInsert: { createdAt: time } },
      { upsert: true }
    );
    const stops = await col(STOPS)
      .find({ line: report.line, start: { $lt: report.end }, end: { $gt: report.start } }, { projection: { _id: 1 } })
      .maxTimeMS(timeLimit())
      .toArray();
    for (const stop of stops) await refreshStopReasons(stop._id);
    stats.reports += 1;
    return { status: 'processed', attached: stops.length };
  }

  async function applyOrder(record) {
    const snapshot = normalizeOrderSnapshot(record, now());
    if (!snapshot) {
      stats.skipped += 1;
      return { status: 'skipped' };
    }
    const time = now();
    const update = {
      $setOnInsert: {
        line: snapshot.line,
        orderRef: snapshot.orderRef,
        statusHistory: [],
        createdAt: time
      },
      $set: {
        ...withoutEmpty({
          deviceId: snapshot.deviceId,
          company: snapshot.company,
          productId: snapshot.productId,
          productName: snapshot.productName,
          plannedItems: snapshot.plannedItems,
          reportedCount: snapshot.reportedCount,
          itemsPerBox: snapshot.itemsPerBox
        }),
        updatedAt: time
      },
      $min: { firstSeen: snapshot.seenAt },
      $max: { lastSeen: snapshot.seenAt }
    };
    if (snapshot.timeStart) update.$addToSet = { timeStarts: snapshot.timeStart };
    await col(ORDER_RUNS).updateOne({ _id: snapshot._id }, update, { upsert: true });
    await col(ORDER_RUNS).updateOne(
      { _id: snapshot._id, status: { $ne: snapshot.status } },
      {
        $set: { status: snapshot.status, statusSince: snapshot.seenAt },
        $push: { statusHistory: { status: snapshot.status, from: snapshot.seenAt } }
      }
    );

    const known = orders.get(snapshot.line);
    if (!known || !known.seenAt || new Date(known.seenAt) <= snapshot.seenAt) {
      orders.set(snapshot.line, {
        orderRef: snapshot.orderRef,
        status: snapshot.status,
        seenAt: snapshot.seenAt
      });
    }
    stats.orders += 1;
    return { status: 'processed' };
  }

  // Stop types pass through /SAP_tipos_inc when an operator opens the Stops page.
  // Codes seen before are updated; codes SAP no longer lists are kept.
  async function applyStopTypes(record) {
    const codes = normalizeStopTypes(record && record.line, record && record.types, now());
    if (!codes.length) {
      stats.skipped += 1;
      return { status: 'skipped' };
    }
    const time = now();
    for (const { _id, ...fields } of codes) {
      await col(STOP_CODES).updateOne(
        { _id },
        { $set: { ...withoutEmpty(fields), updatedAt: time }, $setOnInsert: { createdAt: time } },
        { upsert: true }
      );
    }
    stats.stopCodes += codes.length;
    return { status: 'processed', codes: codes.length };
  }

  async function handle(task) {
    if (!task) return null;
    if (task.type === 'collection') return followCollection(task.name);
    if (task.type === 'order') return applyOrder(task.record);
    if (task.type === 'stop') return applyReport(task.record);
    if (task.type === 'stopTypes') return applyStopTypes(task.record);
    throw new Error(`Unknown task type ${task.type}`);
  }

  return {
    init,
    handle,
    applyRawReading,
    applyOrder,
    applyReport,
    applyStopTypes,
    followCollection,
    followedCollections: () => [...followed],
    collectionForDevice: (deviceId) => (
      mappingsByDevice.has(String(deviceId)) ? rawCollectionName(deviceId) : null
    ),
    stats: () => ({ ...stats })
  };
}

module.exports = {
  createFactEngine,
  rawCollectionName
};
