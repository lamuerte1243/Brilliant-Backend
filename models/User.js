/**
 * User Model — clients + admins + experts
 */

'use strict';

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const { SALT_ROUNDS, ROLES } = require('../config/constants');

const userSchema = new mongoose.Schema({

  // ── Identity ────────────────────────────────────────────────────────────────
  firstName:  { type: String, required: [true, 'First name is required'], trim: true, maxlength: 50 },
  lastName:   { type: String, required: [true, 'Last name is required'],  trim: true, maxlength: 50 },
  email:      { type: String, required: [true, 'Email is required'], unique: true,
                lowercase: true, trim: true,
                match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'] },
  password:   { type: String, required: [true, 'Password is required'], minlength: 8, select: false },
  phone:      { type: String, trim: true, default: '' },
  school:     { type: String, trim: true, default: '' },
  avatarUrl:  { type: String, default: '' },

  // ── Role & Status ────────────────────────────────────────────────────────────
  role:   { type: String, enum: Object.values(ROLES), default: ROLES.CLIENT },
  status: { type: String, enum: ['active','suspended','pending','banned'], default: 'active' },

  // ── Student profile ──────────────────────────────────────────────────────────
  studentRole: {
    type: String,
    enum: ['nursing-student','medical-student','allied-health','graduate-student','other',''],
    default: ''
  },

  // ── Stats (denormalized for fast reads) ──────────────────────────────────────
  totalOrders: { type: Number, default: 0 },
  totalSpent:  { type: Number, default: 0 },

  // ── Preferences ──────────────────────────────────────────────────────────────
  subscribeEmail:    { type: Boolean, default: false },
  notifyOnOrderUpdate: { type: Boolean, default: true },
  notifyOnChat:        { type: Boolean, default: true },

  // ── Admin fields ─────────────────────────────────────────────────────────────
  notes:      { type: String, default: '' },     // admin-only notes
  source:     { type: String, default: 'website-signup' },
  tags:       [{ type: String }],

  // ── Password reset ───────────────────────────────────────────────────────────
  passwordResetToken:   { type: String, select: false },
  passwordResetExpires: { type: Date,   select: false },

  // ── Email verification ───────────────────────────────────────────────────────
  emailVerified:       { type: Boolean, default: false },
  emailVerifyToken:    { type: String,  select: false },

  // ── Timestamps ───────────────────────────────────────────────────────────────
  lastLogin:  { type: Date, default: null },

}, { timestamps: true });

// ── Indexes ────────────────────────────────────────────────────────────────────
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ createdAt: -1 });

// ── Virtual: full name ─────────────────────────────────────────────────────────
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// ── Pre-save: hash password ────────────────────────────────────────────────────
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
  next();
});

// ── Method: verify password ────────────────────────────────────────────────────
userSchema.methods.comparePassword = async function(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// ── Method: safe public object (no password) ──────────────────────────────────
userSchema.methods.toPublic = function() {
  const obj = this.toObject({ virtuals: true });
  delete obj.password;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  delete obj.emailVerifyToken;
  delete obj.__v;
  return obj;
};

// ── Static: find active user by email ─────────────────────────────────────────
userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase().trim(), status: { $ne: 'banned' } });
};

module.exports = mongoose.model('User', userSchema);
