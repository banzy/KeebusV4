const express = require('express');
const http = require('http');
const https = require('https');
const path = require('path');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const chalk = require('chalk');
const cron = require('node-cron');

const config = require('./src/config/env');
const { initDatabase, closeDatabase } = require('./src/config/database');
const { ensureIndexes: ensureKvIndexes } = require('./src/config/kvStore');
const { getSslCredentials } = require('./src/config/ssl');
const { ipFilter } = require('./src/middleware/ipFilter');
const { notFoundHandler, globalErrorHandler } = require('./src/middleware/errorHandler');
const { initSockets } = require('./src/sockets');
const telegramService = require('./src/services/telegramService');
const atomicTimeService = require('./src/services/atomicTimeService');
const intelligenceService = require('./src/services/intelligenceService');
const routes = require('./src/routes');

const app = express();

// Global Middlewares
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(morgan('dev'));

// IP Filter
app.use(ipFilter);

// Static assets (if present)
app.use(express.static(path.join(__dirname, 'build')));
app.use('/kb', express.static(path.join(__dirname, 'statics/kb')));
app.use('/QRs', express.static(path.join(__dirname, 'statics/QRs')));
app.use('/apidocs', express.static(path.join(__dirname, 'statics/apidocs')));
app.use('/webapps', express.static(path.join(__dirname, 'statics/webapps')));
app.use('/homealarm', express.static(path.join(__dirname, 'statics/homealarm')));

// API Routes
app.use(routes);

// SPA fallback — serve index.html for any non-API route so React Router works
app.get('*', (req, res, next) => {
  res.sendFile(path.join(__dirname, 'build', 'index.html'), (err) => {
    if (err) next(err);
  });
});

// Error Handling
app.use(notFoundHandler);
app.use(globalErrorHandler);

// Server Bootstrap
async function startServer() {
  console.log(chalk.blue('Starting Keebus Platform Modern Server...'));

  // 1. Initialize MongoDB
  await initDatabase();

  // 2. Initialize MongoDB KV Store Indexes
  await ensureKvIndexes();

  // 3. Initialize Telegram Bot
  telegramService.initTelegram();

  // 4. Check Atomic Clock DST
  await atomicTimeService.checkAtomic();

  // 5. Start Intelligence Polling if enabled
  intelligenceService.maybeStartIntelligencePolling();

  // 5b. Scheduled jobs
  // Daily 06:00 — refresh atomic time and recompute DST for time handling.
  cron.schedule('0 6 * * *', () => {
    console.log(chalk.green(':::::::: > Daily check Atomic Time / DST :::'));
    atomicTimeService.checkAtomic(true).catch((err) => {
      console.error('Scheduled atomic-time check failed:', err.message);
    });
  });
  // Weekly Monday 04:00 — self-restart (process manager is expected to relaunch).
  cron.schedule('0 4 * * 1', () => {
    console.log(chalk.yellow('Scheduled weekly reboot...'));
    process.exit(0);
  });

  // 6. Setup HTTP/HTTPS Server
  let server;
  let port = config.server.port;
  const sslCreds = config.server.useSSL ? getSslCredentials() : null;

  if (sslCreds) {
    server = https.createServer(sslCreds, app);
    port = config.server.sslPort;
    console.log(chalk.keyword('lime')(`Running in HTTPS mode on port ${port}`));
  } else {
    server = http.createServer(app);
    console.log(chalk.yellow(`Running in HTTP mode on port ${port}`));
  }

  // 7. Attach Socket.IO
  initSockets(server);

  server.listen(port, () => {
    console.log(chalk.green(`>>> Keebus Modern Server listening on port ${port} <<<`));
  });

  // Graceful Shutdown
  const shutdown = async (signal) => {
    console.log(chalk.yellow(`\nReceived ${signal}. Shutting down gracefully...`));
    server.close(() => {
      console.log('HTTP/S server closed.');
    });
    await closeDatabase();
    console.log('Database connections closed. Process exiting.');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error(chalk.red('Fatal server startup error:'), err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
