/**
 * JWT Authentication Middleware
 * Verifies Bearer token from Authorization header or 'token' cookie.
 * Attaches req.user (full User document) on success.
 */

const jwt  = require('jsonwebtoken');
const User = require('../models/User');
const { AppError, catchAsync } = require('./errorHandler');
const logger = require('../utils/logger');

// ─── Token Helpers ────────────────────────────────────────────────────────────

/**
 * Generate an access token (short-lived) and refresh token (long-lived)
 */
function generateTokens(userId) {
  const accessToken = jwt.sign(
    { id: userId, type: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  const refreshToken = jwt.sign(
    { id: userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }
  );

  return { accessToken, refreshToken };
}

/**
 * Set refresh token as HttpOnly cookie
 */
function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   30 * 24 * 60 * 60 * 1000  // 30 days in ms
  });
}

/**
 * Extract the raw token string from request
 * Checks: Authorization header → cookie → query param (dev only)
 */
function extractToken(req) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'] || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  if (req.cookies?.token) {
    return req.cookies.token;
  }
  // Allow ?token= in dev for API testing only
  if (process.env.NODE_ENV !== 'production' && req.query?.token) {
    return req.query.token;
  }
  return null;
}

// ─── Protect Middleware (required auth) ──────────────────────────────────────

const protect = catchAsync(async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    throw new AppError('You must be logged in to access this resource', 401, 'UNAUTHORIZED');
  }

  // Verify signature and expiry
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    // Let errorHandler normalise JsonWebTokenError / TokenExpiredError
    throw err;
  }

  if (decoded.type && decoded.type !== 'access') {
    throw new AppError('Invalid token type', 401, 'INVALID_TOKEN');
  }

  // Fetch the user (re-validates they still exist and are active)
  const user = await User.findById(decoded.id).select('+password');
  if (!user) {
    throw new AppError('Account no longer exists', 401, 'ACCOUNT_NOT_FOUND');
  }

  if (user.status === 'suspended') {
    logger.security('Suspended user attempted access', { userId: user._id, email: user.email });
    throw new AppError('Your account has been suspended. Please contact support.', 403, 'ACCOUNT_SUSPENDED');
  }

  if (user.status === 'banned') {
    throw new AppError('Your account has been banned.', 403, 'ACCOUNT_BANNED');
  }

  // Update last login timestamp (non-blocking)
  User.findByIdAndUpdate(user._id, { lastLogin: new Date() }).catch(() => {});

  req.user = user;
  next();
});

// ─── Optional Auth (attaches user if token present, does NOT block) ──────────

const optionalAuth = catchAsync(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findById(decoded.id);
    if (user && user.status === 'active') req.user = user;
  } catch (_) {
    // Invalid token — just proceed without user
  }

  next();
});

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = { protect, optionalAuth, generateTokens, setRefreshCookie };
