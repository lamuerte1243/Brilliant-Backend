/**
 * Auth Routes
 * POST /api/v1/auth/signup
 * POST /api/v1/auth/login
 * POST /api/v1/auth/logout
 * POST /api/v1/auth/refresh
 * POST /api/v1/auth/forgot-password
 * POST /api/v1/auth/reset-password
 * GET  /api/v1/auth/me          (protected)
 */

const express   = require('express');
const router    = express.Router();
const authCtrl  = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter, passwordResetLimiter } = require('../middleware/rateLimiter');
const {
  loginRules,
  signupRules,
  forgotPasswordRules,
  resetPasswordRules
} = require('../utils/validators');

// Public routes (with rate limiters)
router.post('/signup',         authLimiter,         signupRules,         authCtrl.signup);
router.post('/login',          authLimiter,         loginRules,          authCtrl.login);
router.post('/logout',                                                    authCtrl.logout);
router.post('/refresh',                                                   authCtrl.refreshToken);
router.post('/forgot-password', passwordResetLimiter, forgotPasswordRules, authCtrl.forgotPassword);
router.post('/reset-password',  passwordResetLimiter, resetPasswordRules,  authCtrl.resetPassword);

// Protected
router.get('/me', protect, authCtrl.getMe);

module.exports = router;
