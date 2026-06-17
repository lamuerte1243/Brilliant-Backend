/**
 * express-validator Rule Sets
 * Centralised validation chains used by route files.
 * Import: const { loginRules, signupRules, ... } = require('../utils/validators');
 */

const { body, param, query } = require('express-validator');

// ─── Reusable Field Rules ─────────────────────────────────────────────────────

const password = () =>
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number');

const email = (field = 'email') =>
  body(field)
    .isEmail().withMessage('Valid email address is required')
    .normalizeEmail({ gmail_remove_dots: false });

const objectId = (field) =>
  param(field)
    .isMongoId().withMessage(`Invalid ${field} format`);

// ─── Auth ─────────────────────────────────────────────────────────────────────

const loginRules = [
  email(),
  body('password').notEmpty().withMessage('Password is required')
];

const signupRules = [
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be 2–50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be 2–50 characters'),
  email(),
  password(),
  body('confirmPassword')
    .custom((val, { req }) => {
      if (val !== req.body.password) throw new Error('Passwords do not match');
      return true;
    })
];

const forgotPasswordRules = [ email() ];

const resetPasswordRules = [
  body('token').notEmpty().withMessage('Reset token is required'),
  password(),
  body('confirmPassword')
    .custom((val, { req }) => {
      if (val !== req.body.password) throw new Error('Passwords do not match');
      return true;
    })
];

const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('New password must contain at least one uppercase letter')
    .matches(/[0-9]/).withMessage('New password must contain at least one number')
];

// ─── Orders ──────────────────────────────────────────────────────────────────

const createOrderRules = [
  body('clientName')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Client name is required (2–100 chars)'),
  email('clientEmail'),
  body('serviceName')
    .trim()
    .notEmpty()
    .withMessage('Service name is required'),
  body('serviceType')
    .trim()
    .notEmpty()
    .withMessage('Service type is required'),
  body('amount')
    .isFloat({ min: 0 })
    .withMessage('Amount must be a positive number'),
  body('urgency')
    .isIn(['standard', 'express', 'rush', 'super_rush'])
    .withMessage('Invalid urgency level'),
  body('requirements')
    .trim()
    .isLength({ min: 10 })
    .withMessage('Requirements must be at least 10 characters'),
  body('paymentMethod')
    .isIn(['card', 'paypal', 'bank_transfer', 'crypto', 'other'])
    .withMessage('Invalid payment method')
];

const updateOrderStatusRules = [
  body('status')
    .isIn(['pending', 'processing', 'in_review', 'completed', 'delivered', 'cancelled', 'refunded', 'disputed'])
    .withMessage('Invalid status value'),
  body('note').optional().trim()
];

const deliverOrderRules = [
  body('deliveryNote')
    .trim()
    .isLength({ min: 5 })
    .withMessage('Delivery note is required (min 5 characters)'),
  body('deliveryFiles')
    .optional()
    .isArray()
    .withMessage('deliveryFiles must be an array')
];

const rateOrderRules = [
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5')
];

// ─── Users ────────────────────────────────────────────────────────────────────

const updateProfileRules = [
  body('firstName').optional().trim().isLength({ min: 2, max: 50 }),
  body('lastName').optional().trim().isLength({ min: 2, max: 50 }),
  body('phone')
    .optional()
    .trim()
    .matches(/^[\d\s\-\+\(\)]{6,20}$/)
    .withMessage('Invalid phone number format')
];

const updateUserAdminRules = [
  body('role')
    .optional()
    .isIn(['student', 'admin', 'expert', 'support'])
    .withMessage('Invalid role'),
  body('status')
    .optional()
    .isIn(['active', 'suspended', 'pending_verification', 'banned'])
    .withMessage('Invalid status')
];

// ─── Messages (Contact) ───────────────────────────────────────────────────────

const contactMessageRules = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name is required (2–100 chars)'),
  email('email'),
  body('subject')
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Subject is required (3–200 chars)'),
  body('message')
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Message must be 10–5000 characters')
];

const replyMessageRules = [
  body('replyText')
    .trim()
    .isLength({ min: 5, max: 5000 })
    .withMessage('Reply must be 5–5000 characters')
];

// ─── Chat ─────────────────────────────────────────────────────────────────────

const chatMessageRules = [
  body('message')
    .trim()
    .isLength({ min: 1, max: 3000 })
    .withMessage('Message cannot be empty (max 3000 chars)')
];

// ─── Courses ─────────────────────────────────────────────────────────────────

const createCourseRules = [
  body('title')
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Title is required (3–200 chars)'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required'),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be 0 or more'),
  body('level')
    .isIn(['beginner', 'intermediate', 'advanced'])
    .withMessage('Invalid level')
];

// ─── Promo Codes ─────────────────────────────────────────────────────────────

const createPromoRules = [
  body('code')
    .trim()
    .toUpperCase()
    .isLength({ min: 3, max: 30 })
    .withMessage('Code must be 3–30 characters'),
  body('discountType')
    .isIn(['percentage', 'fixed'])
    .withMessage('Invalid discount type'),
  body('discountValue')
    .isFloat({ min: 0.01 })
    .withMessage('Discount value must be greater than 0'),
  body('maxUses')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Max uses must be a positive integer'),
  body('expiresAt')
    .optional()
    .isISO8601()
    .withMessage('expiry must be a valid date (ISO 8601)')
];

const validatePromoRules = [
  body('code').trim().toUpperCase().notEmpty().withMessage('Promo code is required'),
  body('orderAmount').isFloat({ min: 0 }).withMessage('Order amount is required')
];

// ─── Query / Pagination ───────────────────────────────────────────────────────

const paginationRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be 1–100')
];

// ─── Param Validators ─────────────────────────────────────────────────────────

const mongoIdParam  = (field = 'id') => [objectId(field)];

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  // Auth
  loginRules,
  signupRules,
  forgotPasswordRules,
  resetPasswordRules,
  changePasswordRules,
  // Orders
  createOrderRules,
  updateOrderStatusRules,
  deliverOrderRules,
  rateOrderRules,
  // Users
  updateProfileRules,
  updateUserAdminRules,
  // Messages
  contactMessageRules,
  replyMessageRules,
  // Chat
  chatMessageRules,
  // Courses
  createCourseRules,
  // Promos
  createPromoRules,
  validatePromoRules,
  // Utils
  paginationRules,
  mongoIdParam
};
