/**
 * Promo Code Routes
 *
 * POST /api/v1/promos/validate        — validate a promo code (auth optional)
 * GET  /api/v1/promos                 (admin) — list all promo codes
 * POST /api/v1/promos                 (admin) — create promo code
 * PATCH /api/v1/promos/:id/toggle     (admin) — activate / deactivate
 * DELETE /api/v1/promos/:id           (admin) — delete
 */

const express     = require('express');
const router      = express.Router();
const promoCtrl   = require('../controllers/promoController');
const { protect, optionalAuth } = require('../middleware/auth');
const { adminGuard } = require('../middleware/adminGuard');
const {
  createPromoRules,
  validatePromoRules,
  paginationRules,
  mongoIdParam
} = require('../utils/validators');

// Public — validate a code during checkout
router.post('/validate', optionalAuth, validatePromoRules, promoCtrl.validatePromo);

// Admin only
router.get( '/',    protect, adminGuard, paginationRules, promoCtrl.listPromos);
router.post('/',    protect, adminGuard, createPromoRules, promoCtrl.createPromo);
router.patch('/:id/toggle', protect, adminGuard, mongoIdParam('id'), promoCtrl.togglePromo);
router.delete('/:id',       protect, adminGuard, mongoIdParam('id'), promoCtrl.deletePromo);

module.exports = router;
