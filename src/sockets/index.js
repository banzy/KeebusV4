const { Server } = require('socket.io');
const chalk = require('chalk');
const { getDb } = require('../config/database');
const { getDateObjectId, safeObjectId } = require('../utils/objectId');
const pushoverService = require('../services/pushoverService');
const { getUnitsGrid } = require('../routes/telemetry.routes');
const intelligenceService = require('../services/intelligenceService');

let io = null;
let prevClientsCount = 0;

function initSockets(server) {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    allowEIO3: true,
  });

  io.on('connection', (socket) => {
    const clientsCount = io.engine.clientsCount;
    console.log(chalk.green(`Socket connected: ${socket.id}`));
    console.log(chalk.bgBlue.white(`Clients connected: ${clientsCount}`));

    const rawAddress = socket.handshake.address || '';
    const address = rawAddress.includes('::ffff:')
      ? rawAddress.split('::ffff:')[1]
      : rawAddress;
    console.log('New socket connection from:', address);

    const defWidget = {
      idKey: 'AI',
      name: 'AI',
      type: 'knob',
      scale: 10,
      color: '#9a8286',
      min: 0,
      max: 1000,
    };
    socket.emit('setWidget', defWidget);

    socket.on('stopsaction', (data) => {
      console.log('socket message stops:', data);
      io.emit('stopsreturn', { time: Date.now(), line: data.line });
    });

    socket.on('refresh', (data) => {
      if (data && data.idDevice) {
        socket.join(data.idDevice);
        io.to(data.idDevice).emit('events', {
          idDevice: data.idDevice,
          event: data.event,
          reads: data.reads,
        });
        io.to(data.idDevice).emit('keepalive', true);
        // dbwriterAWS sends this after every stored reading. Never throws.
        intelligenceService.notifyReading(data.idDevice);
      }
    });

    socket.on('refcompany', async (data) => {
      if (data && data.company) {
        socket.join(data.company);
        const ret = await getUnitsGrid(data.company);
        const responseData = Array.isArray(ret) ? ret : [ret];
        io.to(data.company).emit('response', responseData);
      }
    });

    socket.on('setUnit', (data) => {
      if (data && data.id) {
        socket.join(data.id);
        io.to(data.id).emit('activeUnit', { id: data.id, new: '110100001' });
      }
    });

    socket.on('disconnect', () => {
      console.log(
        chalk.bgBlue.white(
          `Client disconnected! - Remaining: ${io.engine.clientsCount}`,
        ),
      );
    });

    socket.on('requestLiveData', async (data) => {
      const db = getDb();
      if (!db || !data || !data.idDevice) return;

      const currentClients = io.engine.clientsCount;
      if (prevClientsCount !== currentClients) {
        console.log(chalk.bgGreen(`Clients connected: ${currentClients}`));
        prevClientsCount = currentClients;
      }

      if (currentClients > 40) {
        pushoverService.send('Keebus alert', `${currentClients} clients connected!`);
      }

      const idDevice = String(data.idDevice);
      socket.join(idDevice);
      const company = idDevice.substring(2, 5);
      const collection = 'kvalues_' + company;

      try {
        // Step 1: Query latest value with widget settings
        const aggResults = await db
          .collection(collection)
          .aggregate([
            { $match: { idDevice } },
            { $sort: { _id: -1 } },
            { $limit: 1 },
            {
              $lookup: {
                from: 'widgets',
                localField: 'idDevice',
                foreignField: 'idDevice',
                as: 'settings',
              },
            },
          ])
          .toArray();

        let objMongo = {};
        if (aggResults.length > 0 && aggResults[0]) {
          const res = aggResults[0];
          objMongo = {
            timestamp: getDateObjectId(res._id),
            values: res.reads,
            settings: res.settings,
          };

          const objSetts = objMongo.settings && objMongo.settings[0] ? objMongo.settings[0] : null;
          if (objSetts) {
            const alerts = await db
              .collection('alerts')
              .find({ idDevice })
              .toArray();

            alerts.forEach((entry) => {
              if (entry.key && objSetts[entry.key]) {
                objSetts[entry.key].alert = entry;
              }
            });
          }
        }

        // Step 2: Query today's start
        const now = new Date();
        const startOfDayEpoch =
          Date.parse(
            `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} 00:00:00`,
          ) / 1000;

        const hexTime = Math.floor(startOfDayEpoch).toString(16).padStart(8, '0') + '0000000000000000';
        const todayRecords = await db
          .collection(collection)
          .find({ idDevice, _id: { $gte: safeObjectId(hexTime) } })
          .project({ _id: 0 })
          .limit(1)
          .sort({ _id: 1 })
          .toArray();

        objMongo.todaystart = todayRecords;
        io.to(idDevice).emit('liveDataMongo', objMongo);
      } catch (err) {
        console.error(`Error in requestLiveData for ${idDevice}:`, err.message);
      }
    });
  });

  return io;
}

function getIo() {
  return io;
}

module.exports = {
  initSockets,
  getIo,
};
