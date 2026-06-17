/**
 * Application-wide constants
 */

'use strict';

module.exports = {

  // ── JWT ──────────────────────────────────────────────────────────────────────
  JWT_EXPIRES_IN:       '7d',
  JWT_REFRESH_EXPIRES:  '30d',
  JWT_COOKIE_EXPIRES:   7 * 24 * 60 * 60 * 1000, // 7 days in ms

  // ── Roles ─────────────────────────────────────────────────────────────────────
  ROLES: {
    CLIENT: 'client',
    ADMIN:  'admin',
    EXPERT: 'expert'     // for future multi-staff support
  },

  // ── Order statuses ────────────────────────────────────────────────────────────
  ORDER_STATUS: {
    PENDING:    'pending',
    PROCESSING: 'processing',
    IN_REVIEW:  'in-review',
    COMPLETED:  'completed',
    CANCELLED:  'cancelled',
    REFUNDED:   'refunded'
  },

  // ── Message statuses ──────────────────────────────────────────────────────────
  MESSAGE_STATUS: {
    UNREAD:   'unread',
    READ:     'read',
    REPLIED:  'replied',
    ARCHIVED: 'archived'
  },

  // ── File upload ───────────────────────────────────────────────────────────────
  UPLOAD: {
    MAX_FILE_SIZE:     10 * 1024 * 1024,  // 10 MB
    ALLOWED_TYPES:     ['image/jpeg','image/png','image/webp','image/gif',
                        'application/pdf','application/msword',
                        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                        'text/plain'],
    ALLOWED_EXT:       ['.jpg','.jpeg','.png','.webp','.gif','.pdf','.doc','.docx','.txt'],
    DEST_FOLDER:       'uploads'
  },

  // ── Pagination ─────────────────────────────────────────────────────────────────
  DEFAULT_PAGE_SIZE:   20,
  MAX_PAGE_SIZE:       100,

  // ── Rate limits ───────────────────────────────────────────────────────────────
  AUTH_RATE_LIMIT: {
    windowMs: 15 * 60 * 1000,   // 15 min
    max: 20                      // 20 attempts per window
  },

  // ── Bcrypt ────────────────────────────────────────────────────────────────────
  SALT_ROUNDS: 12,

  // ── Service types ─────────────────────────────────────────────────────────────
  SERVICE_TYPES: [
    'nclex-prep',
    'exam-prep',
    'online-course',
    'essay-writing',
    'tutoring',
    'research-help',
    'other'
  ],

  // ── Urgency tiers ─────────────────────────────────────────────────────────────
  URGENCY: {
    STANDARD:       { key: 'standard',       label: 'Standard',        days: 7,  surcharge: 0    },
    EXPRESS:        { key: 'express-48h',    label: 'Express (48h)',   days: 2,  surcharge: 0.25 },
    RUSH:           { key: 'rush-24h',       label: 'Rush (24h)',      days: 1,  surcharge: 0.50 },
    SUPER_RUSH:     { key: 'super-rush-12h', label: 'Super Rush (12h)',days: 0.5,surcharge: 1.00 }
  }
};
