/**
 * User Routes
 * All protected. Admin-only routes use adminGuard.
 *
 * GET    /api/v1/users              (admin) — list all users
 * GET    /api/v1/users/:id          (admin | self)
 * PATCH  /api/v1/users/:id/profile  (self) — update own profile
 * PATCH  /api/v1/users/:id/password (self) — change password
 * PATCH  /api/v1/users/:id/status   (admin) — suspend/activate
 * PATCH  /api/v1/users/:id/role     (admin) — change role
 * DELETE /api/v1/users/:id          (admin) — soft-delete user
 * GET    /api/v1/users/:id/orders   (admin | self)
 */

const express    = require('express');
const router     = express.Router();
const userCtrl   = require('../controllers/userController');
const { protect }     = require('../middleware/auth');
const { adminGuard }  = require('../middleware/adminGuard');
const { uploadAvatar } = require('../middleware/upload');
const {
  updateProfileRules,
  updateUserAdminRules,
  changePasswordRules,
  paginationRules,
  mongoIdParam
} = require('../utils/validators');

// All routes require login
router.use(protect);

// Admin — list all users
router.get('/', adminGuard, paginationRules, userCtrl.listUsers);

// Get single user (self or admin)
router.get('/:id', mongoIdParam('id'), userCtrl.getUser);

// Update own profile (with optional avatar upload)
router.patch('/:id/profile',  mongoIdParam('id'), uploadAvatar, updateProfileRules, userCtrl.updateProfile);

// Change own password
router.patch('/:id/password', mongoIdParam('id'), changePasswordRules, userCtrl.changePassword);

// Admin — change user status/role
router.patch('/:id/status', adminGuard, mongoIdParam('id'), updateUserAdminRules, userCtrl.updateStatus);
router.patch('/:id/role',   adminGuard, mongoIdParam('id'), updateUserAdminRules, userCtrl.updateRole);

// Admin — delete user
router.delete('/:id', adminGuard, mongoIdParam('id'), userCtrl.deleteUser);

// Get user's orders
router.get('/:id/orders', mongoIdParam('id'), userCtrl.getUserOrders);

module.exports = router;
