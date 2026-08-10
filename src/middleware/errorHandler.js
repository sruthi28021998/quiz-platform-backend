const { validationResult } = require('express-validator');
const { ApiError } = require('../utils/apiError');

// Run after express-validator checks in a route to bail out on invalid input
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(new ApiError(422, 'Validation failed', errors.array()));
  }
  next();
}

// Express error-handling middleware (must have 4 args)
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const message = err.statusCode ? err.message : 'Something went wrong on our end.';

  if (!err.statusCode) {
    // Unexpected error - log full details server-side only
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    details: err.details || undefined,
  });
}

function notFound(req, res) {
  res.status(404).json({ success: false, message: 'Route not found.' });
}

module.exports = { validate, errorHandler, notFound };