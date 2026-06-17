/**
 * PromoCode Model
 */

'use strict';

const mongoose = require('mongoose');

const promoSchema = new mongoose.Schema({

  code:           { type: String, required: true, unique: true, uppercase: true, trim: true },
  description:    { type: String, default: '' },
  discountType:   { type: String, enum: ['percent','fixed'], default: 'percent' },
  discountValue:  { type: Number, required: true, min: 0 },
  minOrder:       { type: Number, default: 0 },
  maxUses:        { type: Number, default: null },    // null = unlimited
  usedCount:      { type: Number, default: 0 },
  maxUsesPerUser: { type: Number, default: 1 },
  expiresAt:      { type: Date, default: null },
  isActive:       { type: Boolean, default: true },
  applicableTo:   [{ type: String }],    // service types this applies to, empty = all
  createdBy:      { type: String, default: 'admin' }

}, { timestamps: true });

promoSchema.index({ code: 1 }, { unique: true });
promoSchema.index({ isActive: 1 });

// ── Method: is this code currently valid? ─────────────────────────────────────
promoSchema.methods.isValid = function(orderAmount) {
  if (!this.isActive) return { valid: false, reason: 'Promo code is inactive' };
  if (this.expiresAt && new Date() > this.expiresAt) return { valid: false, reason: 'Promo code has expired' };
  if (this.maxUses !== null && this.usedCount >= this.maxUses) return { valid: false, reason: 'Promo code usage limit reached' };
  if (orderAmount < this.minOrder) return { valid: false, reason: `Minimum order of $${this.minOrder} required` };
  return { valid: true };
};

// ── Method: calculate discount amount ─────────────────────────────────────────
promoSchema.methods.calculateDiscount = function(orderAmount) {
  if (this.discountType === 'percent') {
    return Math.round((orderAmount * this.discountValue / 100) * 100) / 100;
  }
  return Math.min(this.discountValue, orderAmount);
};

module.exports = mongoose.model('PromoCode', promoSchema);
