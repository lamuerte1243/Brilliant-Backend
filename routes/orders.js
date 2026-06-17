/**
 * Order Routes
 *
 * POST   /api/v1/orders              — create new order (auth optional for guest checkout)
 * GET    /api/v1/orders              (admin) — list all orders with filters/pagination
 * GET    /api/v1/orders/my           (auth) — logged-in user's own orders
 * GET    /api/v1/orders/:id          (auth | admin) — get single order
 * PATCH  /api/v1/orders/:id/status   (admin) — change order status
 * PATCH  /api/v1/orders/:id/deliver  (admin) — mark as delivered + attach files/notes
 * PATCH  /api/v1/orders/:id/assign   (admin) — assign to expert
 * PATCH  /api/v1/orders/:id/rate     (auth) — client rates completed order
 * PATCH  /api/v1/orders/:id/notes    (admin) — update admin notes
 * DELETE /api/v1/orders/:id          (admin) — soft-delete order
 */

const express    = require('express');
const router     = express.Router();
const orderCtrl  = require('../controllers/orderController');
const { protect, optionalAuth } = require('../middleware/auth');
const { adminGuard }  = require('../middleware/adminGuard');
const { uploadOrderFiles } = require('../middleware/upload');
const {
  createOrderRules,
  updateOrderStatusRules,
  deliverOrderRules,
  rateOrderRules,
  paginationRules,
  mongoIdParam
} = require('../utils/validators');

// Create order — optionalAuth allows guest checkout
router.post('/', optionalAuth, createOrderRules, orderCtrl.createOrder);

// Admin — list all orders
router.get('/', protect, adminGuard, paginationRules, orderCtrl.listOrders);

// Authenticated user's own orders
router.get('/my', protect, paginationRules, orderCtrl.myOrders);

// Single order
router.get('/:id', protect, mongoIdParam('id'), orderCtrl.getOrder);

// Admin mutations
router.patch('/:id/status',  protect, adminGuard, mongoIdParam('id'), updateOrderStatusRules, orderCtrl.updateStatus);
router.patch('/:id/deliver', protect, adminGuard, mongoIdParam('id'), uploadOrderFiles, deliverOrderRules, orderCtrl.deliverOrder);
router.patch('/:id/assign',  protect, adminGuard, mongoIdParam('id'), orderCtrl.assignOrder);
router.patch('/:id/notes',   protect, adminGuard, mongoIdParam('id'), orderCtrl.updateNotes);
router.delete('/:id',        protect, adminGuard, mongoIdParam('id'), orderCtrl.deleteOrder);

// Client — rate completed order
router.patch('/:id/rate', protect, mongoIdParam('id'), rateOrderRules, orderCtrl.rateOrder);

module.exports = router;
