'use strict';

const config = require('./config');
const collections = require('./collections');
const segments = require('./segments');
const reasons = require('./reasons');
const orders = require('./orders');
const engine = require('./engine');
const door = require('./door');

module.exports = {
  ...config,
  ...collections,
  ...segments,
  ...reasons,
  ...orders,
  ...engine,
  ...door
};
