/**
 * Course Model — course catalogue
 */

'use strict';

const mongoose = require('mongoose');
const slugify  = require('slugify');

const courseSchema = new mongoose.Schema({

  title:       { type: String, required: true, trim: true },
  slug:        { type: String, unique: true },
  category:    {
    type: String,
    enum: ['NCLEX Prep','Online Courses','Essay Writing','Tutoring','Test Prep','Free Resource','General'],
    default: 'General'
  },
  description: { type: String, default: '' },
  shortDesc:   { type: String, default: '' },

  // ── Pricing ──────────────────────────────────────────────────────────────────
  price:  { type: Number, default: 0 },
  isFree: { type: Boolean, default: false },

  // ── Media ────────────────────────────────────────────────────────────────────
  imageUrl:    { type: String, default: '' },
  videoUrl:    { type: String, default: '' },
  previewUrl:  { type: String, default: '' },   // free sample file/link

  // ── Metadata ─────────────────────────────────────────────────────────────────
  duration:    { type: String, default: '' },       // e.g. "6 weeks"
  level:       { type: String, enum: ['Beginner','Intermediate','Advanced','All Levels'], default: 'All Levels' },
  tags:        [{ type: String }],
  featured:    { type: Boolean, default: false },

  // ── Stats ────────────────────────────────────────────────────────────────────
  enrollments: { type: Number, default: 0 },
  rating:      { type: Number, min: 0, max: 5, default: 0 },
  reviewCount: { type: Number, default: 0 },

  // ── Status ───────────────────────────────────────────────────────────────────
  status: { type: String, enum: ['published','draft','archived'], default: 'draft' },

  // ── Checkout link ────────────────────────────────────────────────────────────
  checkoutService: { type: String, default: '' },   // maps to checkout.html?service=...
  checkoutUrl:     { type: String, default: '' },   // full override URL if needed

  // ── Content for enrolled users ───────────────────────────────────────────────
  materials: [{
    title: String,
    type:  { type: String, enum: ['pdf','video','link','doc'], default: 'link' },
    url:   String,
    order: { type: Number, default: 0 }
  }],

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }

}, { timestamps: true });

courseSchema.index({ slug: 1 }, { unique: true });
courseSchema.index({ status: 1, featured: -1 });
courseSchema.index({ category: 1 });

// Auto-generate slug
courseSchema.pre('save', function(next) {
  if (this.isModified('title') || !this.slug) {
    this.slug = slugify(this.title, { lower: true, strict: true });
  }
  next();
});

module.exports = mongoose.model('Course', courseSchema);
