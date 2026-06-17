/**
 * Winston Structured Logger
 * Outputs JSON in production, colorized text in development
 * Log files: logs/combined.log, logs/error.log, logs/http.log
 */

const winston = require('winston');
const path    = require('path');
const fs      = require('fs');

// Ensure logs directory exists
const logsDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

// ─── Custom Formats ──────────────────────────────────────────────────────────

const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp, stack, ...meta }) => {
    let log = `[${timestamp}] ${level}: ${message}`;
    if (stack) log += `\n${stack}`;
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
    if (metaStr) log += `\n${metaStr}`;
    return log;
  })
);

const prodFormat = combine(
  timestamp(),
  errors({ stack: true }),
  json()
);

const isDev = process.env.NODE_ENV !== 'production';

// ─── Transports ──────────────────────────────────────────────────────────────

const transports = [
  // Console — always active
  new winston.transports.Console({
    format: isDev ? devFormat : prodFormat,
    handleExceptions: true,
    handleRejections: true
  }),

  // Combined log — all levels ≥ info
  new winston.transports.File({
    filename: path.join(logsDir, 'combined.log'),
    format: prodFormat,
    maxsize: 10 * 1024 * 1024,  // 10 MB
    maxFiles: 5,
    tailable: true
  }),

  // Error log — only errors
  new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    format: prodFormat,
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
    tailable: true
  }),

  // HTTP access log — separate file for http level
  new winston.transports.File({
    filename: path.join(logsDir, 'http.log'),
    level: 'http',
    format: prodFormat,
    maxsize: 20 * 1024 * 1024,
    maxFiles: 7,
    tailable: true
  })
];

// ─── Logger Instance ─────────────────────────────────────────────────────────

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (isDev ? 'debug' : 'http'),
  levels: winston.config.npm.levels,  // error, warn, info, http, verbose, debug, silly
  transports,
  exitOnError: false
});

// ─── Morgan-compatible Stream ─────────────────────────────────────────────────
// Used in server.js: morgan('combined', { stream: logger.stream })
logger.stream = {
  write: (message) => logger.http(message.trim())
};

// ─── Helper Shortcuts ─────────────────────────────────────────────────────────
/**
 * Log a database query (debug level only)
 */
logger.db = (operation, collection, query = {}) => {
  logger.debug(`[DB] ${operation} on ${collection}`, { query });
};

/**
 * Log an incoming API request (info level)
 */
logger.api = (method, path, userId = 'anon') => {
  logger.info(`[API] ${method} ${path}`, { userId });
};

/**
 * Log a security event (warn level)
 */
logger.security = (event, details = {}) => {
  logger.warn(`[SECURITY] ${event}`, details);
};

module.exports = logger;
