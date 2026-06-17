/**
 * Global Error Handler Middleware
 * Must be the LAST middleware registered in server.js (app.use(errorHandler))
 * Normalises all errors into a consistent JSON response shape.
 */

const { validationResult } = require('express-validator');
const logger = require('../utils/logger');

// ─── Custom App Error Class ───────────────────────────────────────────────────

class AppError extends Error {
  /**
   * @param {string} message   - Human-readable message
   * @param {number} statusCode - HTTP status code
   * @param {string} [code]    - Machine-readable error code (for frontend)
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode  = statusCode;
    this.code        = code;
    this.isOperational = true;  // Operational errors are expected (vs programmer bugs)
    Error.captureStackTrace(this, this.constructor);
  }
}

// ─── Validation Error Extractor ───────────────────────────────────────────────

/**
 * Call this at the start of route handlers to surface express-validator errors.
 * Returns null if valid; throws AppError(422) if invalid.
 */
function validate(req) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map(e => `${e.path}: ${e.msg}`).join('; ');
    throw new AppError(messages, 422, 'VALIDATION_ERROR');
  }
}

// ─── Error Normalisers ────────────────────────────────────────────────────────

function handleMongooseError(err) {
  // Duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const value = Object.values(err.keyValue || {})[0];
    return new AppError(`${field} '${value}' is already in use`, 409, 'DUPLICATE_KEY');
  }

  // Validation errors (Mongoose schema)
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message).join('; ');
    return new AppError(messages, 422, 'VALIDATION_ERROR');
  }

  // Cast errors (bad ObjectId format)
  if (err.name === 'CastError') {
    return new AppError(`Invalid ${err.path}: ${err.value}`, 400, 'INVALID_ID');
  }

  return null;
}

function handleJWTError(err) {
  if (err.name === 'JsonWebTokenError')  return new AppError('Invalid or malformed token', 401, 'INVALID_TOKEN');
  if (err.name === 'TokenExpiredError')  return new AppError('Token has expired — please log in again', 401, 'TOKEN_EXPIRED');
  if (err.name === 'NotBeforeError')     return new AppError('Token not yet active', 401, 'TOKEN_NOT_ACTIVE');
  return null;
}

function handleMulterError(err) {
  if (err.code === 'LIMIT_FILE_SIZE')    return new AppError('File too large (max 10 MB)', 413, 'FILE_TOO_LARGE');
  if (err.code === 'LIMIT_FILE_COUNT')   return new AppError('Too many files uploaded at once', 400, 'TOO_MANY_FILES');
  if (err.code === 'LIMIT_UNEXPECTED_FILE') return new AppError('Unexpected file field', 400, 'UNEXPECTED_FILE');
  return null;
}

// ─── Main Error Handler ───────────────────────────────────────────────────────

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let error = err;

  // Normalise known error types
  const mongoNorm  = handleMongooseError(err);
  const jwtNorm    = handleJWTError(err);
  const multerNorm = err.name === 'MulterError' ? handleMulterError(err) : null;

  if (mongoNorm)  error = mongoNorm;
  if (jwtNorm)    error = jwtNorm;
  if (multerNorm) error = multerNorm;

  // Ensure statusCode exists
  if (!error.statusCode) error.statusCode = 500;

  // Log level based on severity
  const logMeta = {
    method:     req.method,
    url:        req.originalUrl,
    statusCode: error.statusCode,
    userId:     req.user?._id || 'anon',
    ip:         req.ip
  };

  if (error.statusCode >= 500) {
    logger.error(`[${error.statusCode}] ${error.message}`, { ...logMeta, stack: error.stack });
  } else if (error.statusCode >= 400) {
    logger.warn(`[${error.statusCode}] ${error.message}`, logMeta);
  }

  // Production: hide stack traces and programmer-error messages
  const isDev = process.env.NODE_ENV !== 'production';
  const isOperational = error.isOperational === true;

  const response = {
    success: false,
    error: {
      code:    error.code || 'ERROR',
      message: (isDev || isOperational) ? error.message : 'Something went wrong. Please try again.',
      ...(isDev && { stack: error.stack })
    }
  };

  res.status(error.statusCode).json(response);
}

// ─── 404 Handler (mount BEFORE errorHandler) ─────────────────────────────────

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

// ─── Async Wrapper ────────────────────────────────────────────────────────────
/**
 * Wraps async route handlers to automatically catch and forward errors.
 * Usage: router.get('/path', catchAsync(async (req, res, next) => { ... }))
 */
function catchAsync(fn) {
  return function(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { errorHandler, notFoundHandler, catchAsync, AppError, validate };
