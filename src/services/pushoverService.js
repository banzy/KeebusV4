const Pushover = require('node-pushover');
const config = require('../config/env');

let pushClient = null;

function getPushClient() {
  if (!pushClient) {
    pushClient = new Pushover({
      token: config.pushover.token,
      user: config.pushover.user,
    });
  }
  return pushClient;
}

const pushoverService = {
  send(title, message) {
    return new Promise((resolve) => {
      try {
        const client = getPushClient();
        client.send(title, message, (err, res) => {
          if (err) {
            console.error('Pushover error:', err);
            resolve({ success: false, error: err });
          } else {
            resolve({ success: true, res });
          }
        });
      } catch (e) {
        console.error('Pushover exception:', e.message);
        resolve({ success: false, error: e.message });
      }
    });
  },
};

module.exports = pushoverService;
