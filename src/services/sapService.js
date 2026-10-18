const axios = require('axios');
const chalk = require('chalk');
const config = require('../config/env');
const logger = require('../utils/logger');
const { getDb } = require('../config/database');

function safeHeaderValue(val) {
  return String(val || '').replace(/[^a-zA-Z0-9-_]/g, '_');
}

function buildSapTrace(body) {
  const stopKey = safeHeaderValue(`keebus-stop-${body.line}-${body.tmstart}-${body.tmend}`);
  return {
    stopKey,
    requestId: stopKey,
    idempotencyKey: stopKey,
  };
}

async function insertStopSapRecord(record) {
  const db = getDb();
  if (!db) return { ok: false, error: 'DB_NOT_CONNECTED' };
  try {
    const rs = await db.collection('linestops_010').insertOne(record);
    console.log(chalk.yellow(`${rs.insertedId} INSERTED in MAIN: linestops_010`));
    return { ok: true, insertedId: rs.insertedId };
  } catch (e) {
    console.error('insertStopSapRecord failed:', e.message);
    return { ok: false, error: e.message };
  }
}

async function updateStopSapStatus(select, set) {
  const db = getDb();
  if (!db) return { ok: false, error: 'DB_NOT_CONNECTED' };
  try {
    const rs = await db.collection('linestops_010').updateOne(select, { $set: set });
    return { ok: true, modifiedCount: rs.modifiedCount };
  } catch (e) {
    console.error('updateStopSapStatus failed:', e.message);
    return { ok: false, error: e.message };
  }
}

// Audit copy of every /SAP_crea_ticket forward/error (same content as the txt logs).
// Fire-and-forget: a DB problem here must never affect the ticket response.
async function saveSapTicket(kind, event) {
  const db = getDb();
  if (!db) return { ok: false, error: 'DB_NOT_CONNECTED' };
  try {
    const rs = await db.collection('SAP_ticket').insertOne({
      kind,
      ...event,
      createdAt: new Date(),
      ts: Date.now(),
    });
    return { ok: true, insertedId: rs.insertedId };
  } catch (e) {
    console.error('saveSapTicket failed:', e.message);
    return { ok: false, error: e.message };
  }
}

const sapService = {
  buildSapTrace,
  saveSapTicket,
  insertStopSapRecord,
  updateStopSapStatus,

  async createIncid(data, timeout = 30000, retries = 3, requestMeta = {}) {
    for (let i = 0; i <= retries; i++) {
      const attempt = i + 1;
      const startedAt = Date.now();
      try {
        if (i > 0) console.log(`::: createIncid retry ${i}/${retries}`);
        else console.log('::: createIncid', data);

        const traceHeaders = {};
        if (requestMeta.requestId) {
          traceHeaders['X-Keebus-Request-Id'] = requestMeta.requestId;
        }
        if (requestMeta.idempotencyKey) {
          traceHeaders['Idempotency-Key'] = requestMeta.idempotencyKey;
        }
        if (requestMeta.stopKey) {
          traceHeaders['X-Keebus-Stop-Key'] = requestMeta.stopKey;
        }

        // Serialize once: the exact string logged below is the exact body sent.
        const body = JSON.stringify({ aufnr: data.aufnr, werks: 1000, ...data });
        logger.sapBody(body);
        sapService.saveSapTicket('body_sent', {
          requestId: requestMeta.requestId || null,
          attempt,
          body,
        });

        const rs = await axios({
          url: config.sap.chvHost + '/crea_ticket?sap-client=100',
          method: 'post',
          data: body,
          headers: {
            'Content-Type': 'application/json',
            Authorization: config.sap.chvAuth,
            ...traceHeaders,
          },
          timeout,
        });

        logger.sap({
          requestId: requestMeta.requestId || null,
          idempotencyKey: requestMeta.idempotencyKey || null,
          stopKey: requestMeta.stopKey || null,
          endpoint: '/crea_ticket?sap-client=100',
          attempt,
          maxAttempts: retries + 1,
          line: data.arbpl || null,
          tmstart: data.tmstart || null,
          tmend: data.tmend || null,
          timeoutMs: timeout,
          durationMs: Date.now() - startedAt,
          status: 'success',
          sapOk: rs.data && rs.data.ok ? rs.data.ok : null,
          httpStatus: rs.status || null,
          errorCode: null,
        });

        return rs.data;
      } catch (err) {
        const isTimeout = err.code === 'ECONNABORTED';
        const shouldRetry = isTimeout || !err.response;
        const durationMs = Date.now() - startedAt;

        if (!shouldRetry || i === retries) {
          const failureCode = err && err.code ? err.code : true;
          logger.sap({
            requestId: requestMeta.requestId || null,
            idempotencyKey: requestMeta.idempotencyKey || null,
            stopKey: requestMeta.stopKey || null,
            endpoint: '/crea_ticket?sap-client=100',
            attempt,
            maxAttempts: retries + 1,
            line: data.arbpl || null,
            tmstart: data.tmstart || null,
            tmend: data.tmend || null,
            timeoutMs: timeout,
            durationMs,
            status: 'failed',
            sapOk: null,
            httpStatus: (err.response && err.response.status) || null,
            errorCode: failureCode,
          });

          return {
            ok: false,
            error: failureCode,
            sapStatus: isTimeout ? 'timeout' : 'failed',
            errorInfo: (err.response && err.response.data) || null,
          };
        }
      }
    }
  },

  async getIncidentTypes(line = 'B21') {
    try {
      const response = await axios.post(
        `${config.sap.chvHost}/tipos_inc?sap-client=100`,
        { werks: 1000, arbpl: line },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: config.sap.chvAuth,
          },
          timeout: 10000,
        },
      );
      return response.data;
    } catch (err) {
      console.error('SAP tipos_inc error:', err.message);
      return { error: 'Failed to fetch incident types from SAP', message: err.message };
    }
  },
};

module.exports = sapService;
