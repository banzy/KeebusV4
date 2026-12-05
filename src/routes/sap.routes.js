const express = require('express');
const chalk = require('chalk');

const dbService = require('../services/dbService');
const sapService = require('../services/sapService');
const atomicTimeService = require('../services/atomicTimeService');
const intelligenceService = require('../services/intelligenceService');
const logger = require('../utils/logger');

const router = express.Router();
const poolSAP = {};

// Each /SAP_crea_ticket event goes to its txt log and to the SAP_ticket collection.
// To stop writing the txt files later, drop the logger.* line in each helper.
function recordSapForward(event) {
  logger.sapForward(event);
  sapService.saveSapTicket('forwarded', event);
}

function recordSapError(event) {
  logger.sapError(event);
  sapService.saveSapTicket('error', event);
}

// POST /poolSAP
router.post('/poolSAP', async (req, res) => {
  const q = req.body;
  if (!poolSAP[q.unit]) {
    poolSAP[q.unit] = { unit: q.unit, order: q.data };
  }
  const collection = 'orders_' + q.unit.substring(2, 5);

  if (q.data !== 0 && q.data !== '0') {
    try {
      const rs = await dbService.updateRecords(
        collection,
        {
          unit: q.unit,
          ref: poolSAP[q.unit].order.ref,
          idTime: { $gt: poolSAP[q.unit].order.idTime },
        },
        { status: q.newstatus },
      );
      return res.status(200).send(rs);
    } catch (error) {
      return res.status(500).send(error);
    }
  } else {
    delete poolSAP[q.unit];
    return res.status(200).send({ poolSAP });
  }
});

// POST /SAP_crea_ticket
router.post('/SAP_crea_ticket', async (req, res) => {
  await atomicTimeService.checkAtomic(atomicTimeService.checkIfWithinDSTChangeWindow());
  const offset = atomicTimeService.getDST() ? 7200 : 3600;
  const body = req.body;

  if (body.line && body.motive && body.tmstart && body.tmend) {
    const data = {
      // SAP expects the order number as a string: "<serial>" or "0" when there is no order
      aufnr: body.ref == null || body.ref === '' ? '0' : String(body.ref),
      arbpl: body.line,
      grund: body.motive,
      ltxa1: body.comment || '',
      tmstart: body.tmstart + offset,
      tmend: body.tmend + offset,
      offset,
    };
    const dap = body.stopdata || {};
    const stopSelect = { line: body.line, from: body.tmstart, to: body.tmend };
    const sapTrace = sapService.buildSapTrace(body);

    const rs = await dbService.getRecordsMapProm('linestops_010', stopSelect, { _id: 0 }, 1, { _id: -1 });
    const existingStop = rs && rs.length > 0 ? rs[0] : null;

    if (existingStop && existingStop.kisdd && existingStop.pernr && Number(existingStop.posnr) > 0) {
      intelligenceService.processIntelligenceRecord('processStopEvent', existingStop);
      return res.status(200).json({
        ok: 'X',
        createdObject: {
          kisdd: existingStop.kisdd,
          pernr: existingStop.pernr,
          posnr: existingStop.posnr,
        },
      });
    }

    const pendingStop = {
      ...dap,
      line: body.line,
      from: body.tmstart,
      to: body.tmend,
      sapStatus: 'pending',
      sapError: null,
      sapRequestId: sapTrace.requestId,
      sapIdempotencyKey: sapTrace.idempotencyKey,
      sapStopKey: sapTrace.stopKey,
      sapRequestedAt: Date.now(),
      sapUpdatedAt: Date.now(),
    };

    if (!existingStop) {
      const pendingWrite = await sapService.insertStopSapRecord(pendingStop);
      if (!pendingWrite.ok) {
        logger.error('::: SAP ERROR local pending insert failed -> ' + JSON.stringify({ stop: stopSelect, sapTrace }));
        recordSapError({ type: 'local pending insert failed', stop: stopSelect, sapTrace, data });
        return res.status(200).json({ error: 'LOCAL_STOP_RECORD_FAILED' });
      }
      logger.stop(`to MongoDB pending -> ${pendingStop.line}`);
    } else {
      await sapService.updateStopSapStatus(stopSelect, {
        sapStatus: 'pending',
        sapError: null,
        sapRequestId: sapTrace.requestId,
        sapIdempotencyKey: sapTrace.idempotencyKey,
        sapStopKey: sapTrace.stopKey,
        sapUpdatedAt: Date.now(),
      });
    }
    // The operator's reason is known once the stop is stored locally, whatever SAP answers.
    intelligenceService.processIntelligenceRecord('processStopEvent', pendingStop);

    let incid = await sapService.createIncid(data, 30000, 3, sapTrace);

    if (incid.ok === 'X') {
      dap.kisdd = incid.createdObject.kisdd;
      dap.pernr = incid.createdObject.pernr;
      dap.posnr = incid.createdObject.posnr;
      const statusWrite = await sapService.updateStopSapStatus(stopSelect, {
        kisdd: dap.kisdd,
        pernr: dap.pernr,
        posnr: dap.posnr,
        sapStatus: 'created',
        sapError: null,
        sapRequestId: sapTrace.requestId,
        sapIdempotencyKey: sapTrace.idempotencyKey,
        sapStopKey: sapTrace.stopKey,
        sapUpdatedAt: Date.now(),
      });
      if (statusWrite.ok) intelligenceService.processIntelligenceRecord('processStopEvent', {
        ...pendingStop, ...dap, sapStatus: 'created',
      });
    } else {
      // Retry on format/tmstart mismatch
      if (
        incid.errorInfo &&
        incid.errorInfo.description &&
        (incid.errorInfo.description.includes('Formato') || incid.errorInfo.description.includes('Tmstart'))
      ) {
        const incidRepetition = await sapService.createIncid(data, 30000, 3, sapTrace);
        if (incidRepetition.ok === 'X') {
          incid = incidRepetition;
          dap.kisdd = incidRepetition.createdObject.kisdd;
          dap.pernr = incidRepetition.createdObject.pernr;
          dap.posnr = incidRepetition.createdObject.posnr;
          const statusWrite = await sapService.updateStopSapStatus(stopSelect, {
            kisdd: dap.kisdd,
            pernr: dap.pernr,
            posnr: dap.posnr,
            sapStatus: 'created',
            sapError: null,
            sapRequestId: sapTrace.requestId,
            sapIdempotencyKey: sapTrace.idempotencyKey,
            sapStopKey: sapTrace.stopKey,
            sapUpdatedAt: Date.now(),
          });
          if (statusWrite.ok) intelligenceService.processIntelligenceRecord('processStopEvent', {
            ...pendingStop, ...dap, sapStatus: 'created',
          });
        }
      }

      if (incid.ok !== 'X') {
        const finalStatus = incid.sapStatus || 'failed';
        const statusWrite = await sapService.updateStopSapStatus(stopSelect, {
          sapStatus: finalStatus,
          sapError: incid.error || incid.errorInfo || true,
          sapRequestId: sapTrace.requestId,
          sapIdempotencyKey: sapTrace.idempotencyKey,
          sapStopKey: sapTrace.stopKey,
          sapUpdatedAt: Date.now(),
        });
        if (statusWrite.ok) intelligenceService.processIntelligenceRecord('processStopEvent', {
          ...pendingStop, sapStatus: finalStatus,
        });
      }
    }

    recordSapForward({ ...data, offset, sapTrace, ok: incid.ok === 'X', incid });
    if (incid.ok !== 'X') {
      recordSapError({ type: 'final create_ticket failure', stop: stopSelect, sapTrace, data, incid });
    }

    return res.status(200).json(incid);
  }

  recordSapError({ type: 'bad parameters', body });
  return res.status(400).json({ error: 'Missing required SAP ticket fields' });
});

// POST /SAP_tipos_inc
router.post('/SAP_tipos_inc', async (req, res) => {
  const line = req.body.line || 'B21';
  const data = await sapService.getIncidentTypes(line);
  if (Array.isArray(data)) intelligenceService.processIntelligenceRecord('stopTypes', { line, types: data });
  return res.status(200).json(data);
});

module.exports = router;
