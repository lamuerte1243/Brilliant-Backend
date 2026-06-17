/**
 * Admin Routes — Dashboard & Analytics
 * All routes require protect + adminGuard
 *
 * GET /api/v1/admin/dashboard   — aggregate KPIs (revenue, orders, users)
 * GET /api/v1/admin/activity    — recent activity log entries
 * GET /api/v1/admin/stats/orders — order counts grouped by status
 * GET /api/v1/admin/stats/revenue — revenue by period
 * GET /api/v1/admin/stats/users   — user growth
 */

const express    = require('express');
const router     = express.Router();
const adminCtrl  = require('../controllers/adminController');
const { protect }    = require('../middleware/auth');
const { adminGuard } = require('../middleware/adminGuard');
const { paginationRules } = require('../utils/validators');

// All admin routes require authentication + admin role
router.use(protect, adminGuard);

router.get('/dashboard',       adminCtrl.getDashboard);
router.get('/activity',        paginationRules, adminCtrl.getActivity);
router.get('/stats/orders',    adminCtrl.getOrderStats);
router.get('/stats/revenue',   adminCtrl.getRevenueStats);
router.get('/stats/users',     adminCtrl.getUserStats);

module.exports = router;
