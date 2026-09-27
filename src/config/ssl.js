const fs = require('fs');
const chalk = require('chalk');
const config = require('./env');

function getSslCredentials() {
  const candidates = [
    { cert: config.ssl.certPath, key: config.ssl.keyPath },
    { cert: config.ssl.localCertPath, key: config.ssl.localKeyPath },
    {
      cert: './certif/keebus.pro-0001/fullchain.pem',
      key: './certif/keebus.pro-0001/privkey.pem',
    },
    {
      cert: './localcert/certkeebus.pem',
      key: './localcert/key.pem',
    },
  ];

  for (const pair of candidates) {
    try {
      if (fs.existsSync(pair.cert) && fs.existsSync(pair.key)) {
        console.log(
          chalk.keyword('lime')(`Loaded SSL certs from: ${pair.cert}`),
        );
        return {
          cert: fs.readFileSync(pair.cert, 'utf8'),
          key: fs.readFileSync(pair.key, 'utf8'),
        };
      }
    } catch (e) {
      // Continue searching candidate pairs
    }
  }

  console.warn(
    chalk.yellow(
      'Warning: No valid SSL certificates found on configured paths.',
    ),
  );
  return null;
}

module.exports = {
  getSslCredentials,
};
