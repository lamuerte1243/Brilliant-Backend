/**
 * Auth Controller
 * Handles: signup, login, logout, refresh token, forgot/reset password, getMe
 */

const crypto  = require('crypto');
const User    = require('../models/User');
const { generateTokens, setRefreshCookie } = require('../middleware/auth');
const { AppError, catchAsync, validate }   = require('../middleware/errorHandler');
const email   = require('../utils/email');
const activity = require('../utils/activityLogger');
const logger  = require('../utils/logger');

// ─── Helper: create and send tokens ──────────────────────────────────────────

function sendAuthResponse(res, user, statusCode = 200) {
  const { accessToken, refreshToken } = generateTokens(user._id);

  // Set refresh token in HttpOnly cookie
  setRefreshCookie(res, refreshToken);

  res.status(statusCode).json({
    success: true,
    token:   accessToken,
    user:    user.toPublic()
  });
}

// ─── Signup ───────────────────────────────────────────────────────────────────

exports.signup = catchAsync(async (req, res, next) => {
  validate(req);

  const { firstName, lastName, email: userEmail, password, phone, subscribeEmail } = req.body;

  // Check duplicate email
  const existing = await User.findOne({ email: userEmail.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_TAKEN');
  }

  const user = await User.create({
    firstName: firstName.trim(),
    lastName:  lastName.trim(),
    email:     userEmail.toLowerCase(),
    password,
    phone:     phone?.trim() || '',
    subscribeEmail: subscribeEmail !== false,
    role:      'student',
    status:    'active'
  });

  // Send welcome email (non-blocking)
  email.sendWelcome({ to: user.email, firstName: user.firstName }).catch(err => {
    logger.warn('[Auth] Welcome email failed', { error: err.message });
  });

  activity.signup(req, user.email);
  logger.info('[Auth] New user registered', { userId: user._id, email: user.email });

  sendAuthResponse(res, user, 201);
});

// ─── Login ────────────────────────────────────────────────────────────────────

exports.login = catchAsync(async (req, res, next) => {
  validate(req);

  const { email: userEmail, password } = req.body;

  // Select password field explicitly (it's select:false on schema)
  const user = await User.findOne({ email: userEmail.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status === 'suspended') {
    throw new AppError('Your account has been suspended. Please contact support.', 403, 'ACCOUNT_SUSPENDED');
  }
  if (user.status === 'banned') {
    throw new AppError('Your account has been banned.', 403, 'ACCOUNT_BANNED');
  }

  // Update last login
  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  activity.login(req);
  logger.info('[Auth] User logged in', { userId: user._id, email: user.email });

  sendAuthResponse(res, user);
});

// ─── Logout ───────────────────────────────────────────────────────────────────

exports.logout = catchAsync(async (req, res) => {
  // Clear refresh token cookie
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  });

  res.json({ success: true, message: 'Logged out successfully' });
});

// ─── Refresh Token ────────────────────────────────────────────────────────────

exports.refreshToken = catchAsync(async (req, res) => {
  const jwt = require('jsonwebtoken');
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (!refreshToken) {
    throw new AppError('Refresh token not found', 401, 'NO_REFRESH_TOKEN');
  }

  let decoded;
  try {
    decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
    );
  } catch {
    throw new AppError('Invalid or expired refresh token. Please log in again.', 401, 'INVALID_REFRESH_TOKEN');
  }

  if (decoded.type !== 'refresh') {
    throw new AppError('Invalid token type', 401, 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.id);
  if (!user || user.status !== 'active') {
    throw new AppError('User not found or inactive', 401, 'USER_INACTIVE');
  }

  sendAuthResponse(res, user);
});

// ─── Get Current User ─────────────────────────────────────────────────────────

exports.getMe = catchAsync(async (req, res) => {
  // req.user is set by protect middleware
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  res.json({
    success: true,
    user:    user.toPublic()
  });
});

// ─── Forgot Password ──────────────────────────────────────────────────────────

exports.forgotPassword = catchAsync(async (req, res) => {
  validate(req);

  const userEmail = req.body.email?.toLowerCase();
  const user      = await User.findOne({ email: userEmail });

  // Always respond with same message (prevent email enumeration)
  const msg = 'If an account exists with that email, a password reset link has been sent.';

  if (!user) {
    return res.json({ success: true, message: msg });
  }

  // Generate reset token
  const resetToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken   = crypto.createHash('sha256').update(resetToken).digest('hex');
  user.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
  await user.save({ validateBeforeSave: false });

  // Send email
  try {
    await email.sendPasswordReset({
      to:        user.email,
      firstName: user.firstName,
      resetToken
    });
    logger.info('[Auth] Password reset email sent', { email: user.email });
  } catch (err) {
    // Rollback token if email fails
    user.passwordResetToken   = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });
    throw new AppError('Email could not be sent. Please try again later.', 500, 'EMAIL_FAILED');
  }

  activity.passwordReset(req, user.email);
  res.json({ success: true, message: msg });
});

// ─── Reset Password ───────────────────────────────────────────────────────────

exports.resetPassword = catchAsync(async (req, res) => {
  validate(req);

  const { token, password } = req.body;

  // Hash token to compare with stored hash
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    passwordResetToken:   hashedToken,
    passwordResetExpires: { $gt: Date.now() }
  });

  if (!user) {
    throw new AppError('Password reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
  }

  user.password             = password;
  user.passwordResetToken   = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  logger.info('[Auth] Password reset successful', { userId: user._id });
  activity.log({ action: 'PASSWORD_RESET_COMPLETED', entityType: 'User', entityId: user._id, entityLabel: user.email });

  sendAuthResponse(res, user);
});
