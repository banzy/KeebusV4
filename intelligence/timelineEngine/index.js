'use strict';

const config = require('./config');
const processMachineReading = require('./processMachineReading');
const processSapOrder = require('./processSapOrder');
const processStopEvent = require('./processStopEvent');

module.exports = {
  ...config,
  processMachineReading,
  processSapOrder,
  processStopEvent
};
