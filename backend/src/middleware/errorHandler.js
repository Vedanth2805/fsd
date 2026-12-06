const ApiError = require('../utils/ApiError');

/**
 * Catches requests to undefined API routes.
 */
function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Centralized Express error handler returning clean JSON error responses.
 */
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'identifier'} format.`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const validationErrors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    message = validationErrors[0]?.message || 'Validation failed.';
    details = validationErrors;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || {});
    if (duplicateFields.includes('email')) {
      message = 'An account with this email already exists.';
    } else if (duplicateFields.includes('code')) {
      message = 'A department with this code already exists.';
    } else {
      message = 'Duplicate resource conflict.';
    }
  } else if (statusCode === 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Error]', err);
    message = 'An unexpected server error occurred.';
  }

  const payload = {
    success: false,
    message,
  };
  if (details) {
    payload.errors = details;
  }

  res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
