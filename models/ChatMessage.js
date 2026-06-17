/**
 * ChatMessage Model — real-time per-order chat threads
 */

'use strict';

const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({

  // ── Thread ────────────────────────────────────────────────────────────────────
  orderId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  orderNumber: { type: String, default: '' },      // denormalized for quick display

  // ── Sender ───────────────────────────────────────────────────────────────────
  userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  senderRole:  { type: String, enum: ['client','admin','expert','system'], required: true },
  senderName:  { type: String, required: true },
  senderEmail: { type: String, default: '' },

  // ── Message ───────────────────────────────────────────────────────────────────
  message:     { type: String, required: true },
  messageType: {
    type: String,
    enum: ['text','file-delivery','status-update','system','image'],
    default: 'text'
  },

  // ── Attachments ──────────────────────────────────────────────────────────────
  attachments: [{
    name: String,
    url:  String,
    type: String,
    size: Number
  }],

  // ── Read status ───────────────────────────────────────────────────────────────
  isRead:   { type: Boolean, default: false },
  readAt:   { type: Date, default: null },
  readBy:   [{ type: String }]    // array of user IDs who have read this

}, { timestamps: true });

chatMessageSchema.index({ orderId: 1, createdAt: 1 });
chatMessageSchema.index({ senderEmail: 1 });
chatMessageSchema.index({ isRead: 1, senderRole: 1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
