'use strict';
const assert = require('assert');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const config = require('../src/config/env');
const { productionQuestionsUser } = require('../src/middleware/auth');
const key = fs.existsSync(config.security.jwtKeyPath) ? fs.readFileSync(config.security.jwtKeyPath, 'utf8') : 'default_jwt_secret_dev';
const req = role => ({ headers: { authorization: jwt.sign({ name: 'engineer', role }, key, { algorithm: 'HS256' }) } });
(async () => {
  assert.ok(await productionQuestionsUser(req(0)));
  assert.ok(await productionQuestionsUser(req('0')));
  for (const role of [1, '1', '00', '', null, false]) assert.equal(await productionQuestionsUser(req(role)), null);
  assert.equal(await productionQuestionsUser({ headers: { authorization: 'invalid' } }), null);
  assert.equal(await productionQuestionsUser({ headers: {} }), null);
  console.log('production question role authorization passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
