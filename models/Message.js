/**
 * Message Model — contact form inquiries (not chat)
 */

'use strict';

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({

  // ── Sender ───────────────────────────────────────────────────────────────────
  name:      { type: String, required: true, trim: true },
  firstName: { type: String, trim: true, default: '' },
  lastName:  { type: String, trim: true, default: '' },
  email:     { type: String, required: true, lowercase: true, trim: true },
  phone:     { type: String, trim: true, default: '' },

  // ── Content ──────────────────────────────────────────────────────────────────
  subject:  { type: String, required: true, trim: true },
  message:  { type: String, required: true, trim: true },

  // ── Status ───────────────────────────────────────────────────────────────────
  status: {
    type: String,
    enum: ['unread','read','replied','archived','spam'],
    default: 'unread'
  },
  priority: {
    type: String,
    enum: ['low','normal','high','urgent'],
    default: 'normal'
  },

  // ── Source ───────────────────────────────────────────────────────────────────
  source: {
    type: String,
    enum: ['contact-form','checkout','dashboard','email','other'],
    default: 'contact-form'
  },

  // ── Admin reply ──────────────────────────────────────────────────────────────
  adminReply:    { type: String, default: '' },
  repliedAt:     { type: Date, default: null },
  repliedBy:     { type: String, default: '' },

  // ── User link ────────────────────────────────────────────────────────────────
  userId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },

  // ── Internal ─────────────────────────────────────────────────────────────────
  tags:      [{ type: String }],
  isSpam:    { type: Boolean, default: false },
  ipAddress: { type: String, default: '' }

}, { timestamps: true });

messageSchema.index({ email: 1 });
messageSchema.index({ status: 1 });
messageSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
