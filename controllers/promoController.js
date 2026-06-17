/**
 * Promo Code Controller
 * Validate during checkout + admin CRUD
 */

const PromoCode = require('../models/PromoCode');
const { AppError, catchAsync, validate } = require('../middleware/errorHandler');
const activity = require('../utils/activityLogger');

// ─── Validate Promo Code (public / checkout) ──────────────────────────────────

exports.validatePromo = catchAsync(async (req, res) => {
  validate(req);

  const { code, orderAmount } = req.body;
  const amount = parseFloat(orderAmount);

  const promo = await PromoCode.findOne({ code: code.toUpperCase().trim() });

  if (!promo) {
    throw new AppError('Promo code not found', 404, 'PROMO_NOT_FOUND');
  }

  // Use instance method from model
  const validCheck = promo.isValid(amount);
  if (!validCheck.valid) {
    throw new AppError(validCheck.reason, 400, 'PROMO_INVALID');
  }

  const discountAmount = promo.calculateDiscount(amount);
  const finalAmount    = Math.max(0, amount - discountAmount);

  res.json({
    success:        true,
    code:           promo.code,
    discountType:   promo.discountType,
    discountValue:  promo.discountValue,
    discountAmount: parseFloat(discountAmount.toFixed(2)),
    finalAmount:    parseFloat(finalAmount.toFixed(2)),
    message:        `${promo.discountType === 'percentage' ? promo.discountValue + '%' : '$' + promo.discountValue} discount applied`
  });
});

// ─── List Promo Codes (admin) ─────────────────────────────────────────────────

exports.listPromos = catchAsync(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 20);
  const skip  = (page - 1) * limit;
  const sort  = req.query.sort || '-createdAt';

  const [promos, total] = await Promise.all([
    PromoCode.find().sort(sort).skip(skip).limit(limit),
    PromoCode.countDocuments()
  ]);

  res.json({
    success: true,
    data:    promos,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── Create Promo Code (admin) ────────────────────────────────────────────────

exports.createPromo = catchAsync(async (req, res) => {
  validate(req);

  const { code, discountType, discountValue, maxUses, minOrderAmount, expiresAt, description } = req.body;

  // Check duplicate
  const existing = await PromoCode.findOne({ code: code.toUpperCase().trim() });
  if (existing) throw new AppError('A promo code with this code already exists', 409, 'DUPLICATE_CODE');

  const promo = await PromoCode.create({
    code:            code.toUpperCase().trim(),
    discountType,
    discountValue:   parseFloat(discountValue),
    maxUses:         maxUses ? parseInt(maxUses) : null,
    minOrderAmount:  parseFloat(minOrderAmount || 0),
    expiresAt:       expiresAt ? new Date(expiresAt) : null,
    description:     description?.trim() || '',
    isActive:        true
  });

  activity.promoCreated(req, promo);

  res.status(201).json({ success: true, data: promo });
});

// ─── Toggle Active/Inactive (admin) ──────────────────────────────────────────

exports.togglePromo = catchAsync(async (req, res) => {
  const promo = await PromoCode.findById(req.params.id);
  if (!promo) throw new AppError('Promo code not found', 404, 'NOT_FOUND');

  promo.isActive = !promo.isActive;
  await promo.save();

  res.json({
    success:  true,
    data:     promo,
    message:  `Promo code ${promo.isActive ? 'activated' : 'deactivated'}`
  });
});

// ─── Delete Promo Code (admin) ────────────────────────────────────────────────

exports.deletePromo = catchAsync(async (req, res) => {
  const promo = await PromoCode.findById(req.params.id);
  if (!promo) throw new AppError('Promo code not found', 404, 'NOT_FOUND');

  await promo.deleteOne();
  activity.promoDeleted(req, promo);

  res.status(204).json({ success: true });
});
