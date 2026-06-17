/**
 * ActivityLog Model — audit trail for all admin actions
 */

'use strict';

const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({

  action:       { type: String, required: true },        // e.g. "order_updated", "user_created"
  entityType:   { type: String, default: '' },           // order | user | course | promo | message
  entityId:     { type: String, default: '' },
  entityLabel:  { type: String, default: '' },
  adminUser:    { type: String, default: 'admin' },
  adminId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  details:      { type: String, default: '' },
  ipAddress:    { type: String, default: '' },
  userAgent:    { type: String, default: '' },
  severity:     { type: String, enum: ['info','warning','error'], default: 'info' }

}, { timestamps: true });

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ adminUser: 1 });
activityLogSchema.index({ entityType: 1, entityId: 1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
