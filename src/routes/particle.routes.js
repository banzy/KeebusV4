const express = require('express');
const { isAuthorizedPromise } = require('../middleware/auth');
const particleService = require('../services/particleService');
const dbService = require('../services/dbService');

const router = express.Router();

// POST /spark
router.post('/spark', async (req, res) => {
  const auth = await isAuthorizedPromise(req);
  if (auth === false || req.body.id === undefined) {
    return res.status(200).send(false);
  }

  const { id, fn, arg } = req.body;

  if (fn !== undefined) {
    if (fn === 'config') {
      const result = await particleService.callDeviceConfig(id, arg);
      return res.status(200).send(result);
    }
    const result = await particleService.callDeviceFunction(id, fn, arg);
    return res.status(200).send(result);
  } else {
    const result = await particleService.getDeviceInfo(id);
    return res.status(200).json(result);
  }
});

// POST /sparkins
router.post('/sparkins', async (req, res) => {
  const auth =
    req.headers &&
    typeof req.headers.authorization === 'string' &&
    req.headers.authorization === '0000027900812';

  const units = await dbService.getRecordsMapProm('units', { idDevice: req.body.id });
  const unit = units[0];

  if (!unit) {
    return res.status(200).send(false);
  }

  const deviceID = unit.deviceID;
  if (!auth || !deviceID || unit.settingIsOver) {
    return res.status(200).send(false);
  }

  const { fn, arg } = req.body;
  if (fn !== undefined) {
    const result = await particleService.callDeviceFunction(deviceID, fn, arg);
    return res.status(200).send(result);
  } else {
    const result = await particleService.getDeviceInfo(deviceID);
    return res.status(200).json(result);
  }
});

module.exports = router;
