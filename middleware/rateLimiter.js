/**
 * Rate Limiter Configurations
 * Uses express-rate-limit with in-memory store (suitable for single-process Namecheap VPS).
 * For multi-process deployments, swap the store for rate-limit-redis.
 */

const rateLimit = require('express-rate-limit');

// ─── Response Handler ────────────────────────────────────────────────────────

function rateLimitHandler(req, res) {
  res.status(429).json({
    success: false,
    error: {
      code:    'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests. Please slow down and try again later.',
      retryAfter: Math.ceil(res.getHeader('Retry-After') || 60)
    }
  });
}

// ─── Global Limiter ───────────────────────────────────────────────────────────
// 500 requests per 15 minutes per IP — general protection

const globalLimiter = rateLimit({
  windowMs:         15 * 60 * 1000,
  max:              500,
  standardHeaders:  true,
  legacyHeaders:    false,
  handler:          rateLimitHandler,
  skip:             (req) => process.env.NODE_ENV === 'test'
});

// ─── Auth Limiter ─────────────────────────────────────────────────────────────
// 10 login/signup attempts per 15 minutes per IP — brute-force protection

const authLimiter = rateLimit({
  windowMs:         15 * 60 * 1000,
  max:              10,
  standardHeaders:  true,
  legacyHeaders:    false,
  handler:          rateLimitHandler,
  skip:             (req) => process.env.NODE_ENV === 'test',
  // Only count failed requests (status >= 400)
  skipSuccessfulRequests: true,
  message: 'Too many authentication attempts. Please wait 15 minutes.'
});

// ─── Password Reset Limiter ───────────────────────────────────────────────────
// 5 reset requests per hour per IP

const passwordResetLimiter = rateLimit({
  windowMs:        60 * 60 * 1000,
  max:             5,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         rateLimitHandler,
  skip:            (req) => process.env.NODE_ENV === 'test'
});

// ─── Contact Form Limiter ─────────────────────────────────────────────────────
// 5 messages per hour per IP — spam prevention

const contactLimiter = rateLimit({
  windowMs:        60 * 60 * 1000,
  max:             5,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         rateLimitHandler,
  skip:            (req) => process.env.NODE_ENV === 'test'
});

// ─── Upload Limiter ───────────────────────────────────────────────────────────
// 20 uploads per 10 minutes per IP

const uploadLimiter = rateLimit({
  windowMs:        10 * 60 * 1000,
  max:             20,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         rateLimitHandler,
  skip:            (req) => process.env.NODE_ENV === 'test'
});

// ─── API Limiter (for public endpoints) ──────────────────────────────────────

const apiLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             200,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         rateLimitHandler,
  skip:            (req) => process.env.NODE_ENV === 'test'
});

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  globalLimiter,
  authLimiter,
  passwordResetLimiter,
  contactLimiter,
  uploadLimiter,
  apiLimiter
};
