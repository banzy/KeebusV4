function notFoundHandler(req, res, next) {
  res.status(404).json({ error: 'not allowed', path: req.originalUrl });
}

function globalErrorHandler(err, req, res, next) {
  console.error('Unhandled server error:', err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: true,
    message: err.message || 'Internal server error',
  });
}

module.exports = {
  notFoundHandler,
  globalErrorHandler,
};
