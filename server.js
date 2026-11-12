const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const chalk = require('chalk');
const cron = require('node-cron');

const config = require('./src/config/env');
const {
  initDatabase,
  closeDatabase,
  getClient,
} = require('./src/config/database');
const { ensureIndexes: ensureKvIndexes } = require('./src/config/kvStore');
const { ipFilter } = require('./src/middleware/ipFilter');
const {
  notFoundHandler,
  globalErrorHandler,
} = require('./src/middleware/errorHandler');
const { initSockets, getIo } = require('./src/sockets');
const telegramService = require('./src/services/telegramService');
const atomicTimeService = require('./src/services/atomicTimeService');
const intelligenceService = require('./src/services/intelligenceService');
const routes = require('./src/routes');
const { createHub } = require('./hub');

const app = express();

// TLS is terminated by AWS in front of the instance (Lightsail-managed
// certificate), so Node serves plain HTTP. Trust the first proxy hop so
// req.ip reflects the real client instead of the proxy address.
app.set('trust proxy', 1);

// Access log first, so hub requests are logged too.
app.use(
  morgan(config.isProduction ? 'combined' : 'dev', {
    skip: (req) => req.path.startsWith('/assets/'),
  }),
);

// The hub (analytics and future non-Keebus features) comes before the global
// middleware and the IP filter: it brings its own CORS, body limits and
// authentication, so beacons from outside never meet the IP whitelist.
const hub = createHub({
  getClient,
  extraCorsOrigins: config.security.corsOrigins,
});
app.use(hub.router);

// Global Middlewares
const allowedOrigins = new Set(config.security.corsOrigins);

app.use(
  cors({
    origin(origin, callback) {
      // No Origin: same-origin navigation, curl, and server-to-server calls.
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Extra diagnostics next to morgan for order lookups. Must not mutate the
// payload — Stops.js walks the full array from /api/readOrders.
app.use((req, res, next) => {
  try {
    const url = req.originalUrl || req.url || '';
    if (!url.includes('/api/readOrders')) return next();

    // console.log(chalk.cyan('[readOrders] incoming'), req.method, url, {
    //   query: req.query,
    //   ip: req.ip,
    // });

    let captured;
    const origSend = res.send.bind(res);
    res.send = function sendWithLog(body) {
      captured = body;
      return origSend(body);
    };

    res.on('finish', () => {
      try {
        let count = null;
        let first = null;
        const parsed =
          typeof captured === 'string' ? JSON.parse(captured) : captured;
        if (Array.isArray(parsed)) {
          count = parsed.length;
          const row = parsed[0];
          if (row && typeof row === 'object') {
            first = {
              line: row.line,
              unit: row.unit,
              ref: row.ref,
              aliasref: row.aliasref,
              status: row.status,
            };
          }
        }
        // console.log(chalk.cyan('[readOrders] done'), {
        //   status: res.statusCode,
        //   count,
        //   first,
        // });
      } catch (err) {
        console.log(chalk.cyan('[readOrders] done'), {
          status: res.statusCode,
          logError: err.message,
        });
      }
    });
  } catch (err) {
    console.log(chalk.red('[readOrders] log middleware error:'), err.message);
  }
  return next();
});

// IP Filter
app.use(ipFilter);

// Static assets (if present)
app.use(express.static(path.join(__dirname, 'build')));
app.use('/kb', express.static(path.join(__dirname, 'statics/kb')));
app.use('/QRs', express.static(path.join(__dirname, 'statics/QRs')));
app.use('/apidocs', express.static(path.join(__dirname, 'statics/apidocs')));
// OEE lives in statics/webapps (login.html, oeepanel.html). Also mount that
// folder at /webapps/oee so /webapps/oee/login.html and
// /webapps/oee/oeepanel.html are served here. Otherwise those paths miss the
// static files and the SPA fallback below sends them to /login.
const webappsDir = path.join(__dirname, 'statics/webapps');
app.use('/webapps/oee', express.static(webappsDir));
app.use('/webapps', express.static(webappsDir));
app.use(
  '/homealarm',
  express.static(path.join(__dirname, 'statics/homealarm')),
);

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

  // Claim the API port before initializing external clients or background jobs.
  // A bad deployment can then fail without starting a second Telegram poller,
  // cron schedule, or intelligence worker.
  const port = config.server.port;
  const server = http.createServer(app);

  // Attach Socket.IO before accepting connections.
  initSockets(server);

  // Handle bind errors explicitly so PM2 receives a clean startup failure
  // instead of Node raising an unhandled Server "error" event.
  await new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      console.log(
        chalk.green(`>>> Keebus Modern Server listening on port ${port} <<<`),
      );
      resolve();
    };

    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port);
  });

  // Initialize dependencies only after this process owns its HTTP port.
  await initDatabase();
  await ensureKvIndexes();
  await hub.init();
  telegramService.initTelegram();
  await atomicTimeService.checkAtomic();
  intelligenceService.maybeStartIntelligencePolling();

  // Daily 06:00 — refresh atomic time and recompute DST for time handling.
  cron.schedule('0 6 * * *', () => {
    console.log(chalk.green(':::::::: > Daily check Atomic Time / DST :::'));
    atomicTimeService.checkAtomic(true).catch((err) => {
      console.error('Scheduled atomic-time check failed:', err.message);
    });
  });
  // Graceful Shutdown. Keep the force timer below PM2's kill_timeout.
  let shuttingDown = false;
  const shutdown = async (reason) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(
      chalk.yellow(`\nReceived ${reason}. Shutting down gracefully...`),
    );

    const forceExit = setTimeout(() => {
      console.error(chalk.red('Graceful shutdown timed out. Forcing exit.'));
      process.exit(1);
    }, 8000);
    forceExit.unref();

    try {
      // Socket.IO clients stay connected, so server.close() alone never finishes.
      await new Promise((resolve, reject) => {
        const io = getIo();
        const done = (err) => (err ? reject(err) : resolve());
        if (io) io.close(done);
        else server.close(done);
      });
      console.log('HTTP server closed.');
      await closeDatabase();
      console.log('Database connections closed. Process exiting.');
      process.exit(0);
    } catch (err) {
      console.error(chalk.red('Shutdown error:'), err.message);
      process.exit(1);
    }
  };

  // Weekly Monday 04:00 — self-restart (PM2 relaunches on exit).
  cron.schedule('0 4 * * 1', () => {
    console.log(chalk.yellow('Scheduled weekly reboot...'));
    shutdown('weekly reboot');
  });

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
