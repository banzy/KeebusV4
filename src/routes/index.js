const express = require('express');

const authRoutes = require('./auth.routes');
const { router: telemetryRoutes } = require('./telemetry.routes');
const { router: ordersRoutes } = require('./orders.routes');
const sapRoutes = require('./sap.routes');
const particleRoutes = require('./particle.routes');
const analyticsRoutes = require('./analytics.routes');
const intelligenceRoutes = require('./intelligence.routes');
const adminRoutes = require('./admin.routes');
const crudRoutes = require('./crud.routes');
const notificationRoutes = require('./notification.routes');
const exportRoutes = require('./export.routes');
const deviceIngestRoutes = require('./deviceIngest.routes');

const mainRouter = express.Router();

mainRouter.use(authRoutes);
mainRouter.use(telemetryRoutes);
mainRouter.use(ordersRoutes);
mainRouter.use(sapRoutes);
mainRouter.use(particleRoutes);
mainRouter.use(analyticsRoutes);
mainRouter.use(intelligenceRoutes);
mainRouter.use(adminRoutes);
mainRouter.use(crudRoutes);
mainRouter.use(notificationRoutes);
mainRouter.use(exportRoutes);
mainRouter.use(deviceIngestRoutes);

module.exports = mainRouter;
