'use strict';

// Same API key check the Keebus API uses for its read endpoints: the raw key
// in the Authorization header.
function hasApiAuth(req, config) {
  return req.headers.authorization === config.apiAuth;
}

module.exports = { hasApiAuth };
