'use strict';

// The hub database is a second database on the MongoDB connection the server
// already holds (same server, same pool). The hub never opens its own client.
// The MongoDB user must be allowed to read and write the hub database.

function createHubDb({ getClient, dbName }) {
  return {
    dbName,
    // Returns the hub Db, or null while the server has no connection.
    get() {
      const client = getClient();
      return client ? client.db(dbName) : null;
    },
  };
}

module.exports = { createHubDb };
