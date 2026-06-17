/**
 * Order Model — all client orders/bookings
 */

'use strict';

const mongoose = require('mongoose');
const { ORDER_STATUS, SERVICE_TYPES } = require('../config/constants');

// Sub-schema for delivery files
const deliveryFileSchema = new mongoose.Schema({
  name:      { type: String, required: true },
  url:       { type: String, required: true },
  type:      { type: String, default: 'link' },  // link | file
  size:      { type: Number, default: 0 },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: false });

// Sub-schema for status history (audit trail)
const statusHistorySchema = new mongoose.Schema({
  status:    { type: String },
  changedBy: { type: String },           // admin username
  note:      { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
}, { _id: false });

const orderSchema = new mongoose.Schema({

  // ── Identifiers ──────────────────────────────────────────────────────────────
  orderNumber: { type: String, unique: true },   // BAM-2024-00001
  userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

  // ── Client info (denormalized snapshot at order time) ────────────────────────
  clientName:  { type: String, required: true, trim: true },
  clientEmail: { type: String, required: true, lowercase: true, trim: true },
  clientPhone: { type: String, default: '' },

  // ── Service ──────────────────────────────────────────────────────────────────
  serviceName: { type: String, required: true },
  serviceType: { type: String, enum: SERVICE_TYPES, default: 'other' },

  // ── Pricing ──────────────────────────────────────────────────────────────────
  amount:      { type: Number, required: true, min: 0 },
  basePrice:   { type: Number, default: 0 },
  urgencyFee:  { type: Number, default: 0 },
  discount:    { type: Number, default: 0 },
  promoCode:   { type: String, default: null },

  // ── Status ───────────────────────────────────────────────────────────────────
  status: {
    type: String,
    enum: Object.values(ORDER_STATUS),
    default: ORDER_STATUS.PENDING
  },
  statusHistory: [statusHistorySchema],

  // ── Urgency ──────────────────────────────────────────────────────────────────
  urgency: {
    type: String,
    enum: ['standard','express-48h','rush-24h','super-rush-12h'],
    default: 'standard'
  },

  // ── Content ──────────────────────────────────────────────────────────────────
  requirements: { type: String, default: '' },
  subject:      { type: String, default: '' },
  instructions: { type: String, default: '' },

  // ── Assignment ───────────────────────────────────────────────────────────────
  assignedTo:  { type: String, default: null },   // expert name/email
  assignedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

  // ── Dates ────────────────────────────────────────────────────────────────────
  dueDate:       { type: Date, default: null },
  deliveryDate:  { type: Date, default: null },
  completedDate: { type: Date, default: null },

  // ── Payment ──────────────────────────────────────────────────────────────────
  paymentMethod:    { type: String, enum: ['card','paypal','bank-transfer','other'], default: 'card' },
  paymentStatus:    { type: String, enum: ['pending','paid','failed','refunded'], default: 'pending' },
  paymentReference: { type: String, default: '' },

  // ── Delivery ─────────────────────────────────────────────────────────────────
  deliveryNote:  { type: String, default: '' },
  deliveryFiles: [deliveryFileSchema],

  // ── Internal ─────────────────────────────────────────────────────────────────
  adminNotes:   { type: String, default: '' },
  priority:     { type: String, enum: ['low','normal','high','urgent'], default: 'normal' },
  isArchived:   { type: Boolean, default: false },
  rating:       { type: Number, min: 1, max: 5, default: null },
  review:       { type: String, default: '' },

}, { timestamps: true });

// ── Indexes ────────────────────────────────────────────────────────────────────
orderSchema.index({ clientEmail: 1 });
orderSchema.index({ userId: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ serviceType: 1, status: 1 });

// ── Pre-save: generate order number ───────────────────────────────────────────
orderSchema.pre('save', async function(next) {
  if (this.isNew && !this.orderNumber) {
    const year  = new Date().getFullYear();
    const count = await mongoose.model('Order').countDocuments();
    this.orderNumber = `BAM-${year}-${String(count + 1).padStart(5, '0')}`;
  }
  // Record status changes
  if (this.isModified('status') && !this.isNew) {
    this.statusHistory.push({
      status:    this.status,
      timestamp: new Date()
    });
  }
  next();
});

// ── Virtual: age in days ───────────────────────────────────────────────────────
orderSchema.virtual('ageInDays').get(function() {
  return Math.floor((Date.now() - this.createdAt) / 86400000);
});

module.exports = mongoose.model('Order', orderSchema);
