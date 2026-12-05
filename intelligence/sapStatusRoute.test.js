'use strict';

const assert = require('assert');
const express = require('express');
const db = require('../src/services/dbService');
const sap = require('../src/services/sapService');
const clock = require('../src/services/atomicTimeService');
const intelligence = require('../src/services/intelligenceService');
const logger = require('../src/utils/logger');

async function run() {
  db.getRecordsMapProm = async () => [];
  clock.checkAtomic = async () => {};
  clock.checkIfWithinDSTChangeWindow = () => false;
  clock.getDST = () => false;
  sap.buildSapTrace = () => ({});
  sap.insertStopSapRecord = async () => ({ ok: true });
  sap.saveSapTicket = () => {};
  logger.stop = logger.sapForward = logger.sapError = () => {};
  const app = express();
  app.use(express.json());
  app.use(require('../src/routes/sap.routes'));
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const success = { ok: 'X', createdObject: { kisdd: 'a', pernr: 'b', posnr: 1 } };
    const cases = [
      { responses: [success], statuses: ['pending', 'created'] },
      { responses: [{ errorInfo: { description: 'Formato' } }, success], statuses: ['pending', 'created'] },
      { responses: [{ error: 'unavailable' }], statuses: ['pending', 'failed'] },
      { responses: [success], statuses: ['pending'], writeFails: true },
    ];
    for (const scenario of cases) {
      const observed = [];
      intelligence.processIntelligenceRecord = (name, record) => observed.push(record.sapStatus);
      sap.createIncid = async () => scenario.responses.shift();
      sap.updateStopSapStatus = async () => ({ ok: !scenario.writeFails });
      const response = await fetch(`http://127.0.0.1:${server.address().port}/SAP_crea_ticket`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ line: 'B13', motive: 'IL01', tmstart: 1700000000, tmend: 1700000060, stopdata: { subcat: 'IL01' } }),
      });
      assert.strictEqual(response.status, 200);
      assert.deepStrictEqual(observed, scenario.statuses);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
