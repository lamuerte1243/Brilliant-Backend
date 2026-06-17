/**
 * Database Seed Script
 * Populates the database with initial courses and promo codes.
 * Usage: node scripts/seed.js
 *        node scripts/seed.js --reset  (drops existing data first)
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const mongoose   = require('mongoose');
const Course     = require('../models/Course');
const PromoCode  = require('../models/PromoCode');
const User       = require('../models/User');
const logger     = require('../utils/logger');

// ─── Sample Data ──────────────────────────────────────────────────────────────

const COURSES = [
  {
    title:       'Academic Essay Writing Masterclass',
    category:    'Writing Skills',
    description: 'Master the art of academic essay writing from structure and argumentation to referencing and style. Suitable for undergraduate and postgraduate students.',
    price:       49.99,
    isFree:      false,
    duration:    '8 hours',
    level:       'beginner',
    status:      'published',
    imageUrl:    '',
    checkoutService: 'Essay Writing',
    materials: [
      { title: 'Essay Structure Guide', url: '#', type: 'pdf' },
      { title: 'Harvard Referencing Cheat Sheet', url: '#', type: 'pdf' }
    ]
  },
  {
    title:       'Research Methodology Fundamentals',
    category:    'Research Skills',
    description: 'Comprehensive introduction to research design, literature reviews, data collection methods, and analysis. Perfect for dissertation students.',
    price:       79.99,
    isFree:      false,
    duration:    '12 hours',
    level:       'intermediate',
    status:      'published',
    imageUrl:    '',
    checkoutService: 'Dissertation',
    materials: [
      { title: 'Research Design Template', url: '#', type: 'doc' },
      { title: 'Literature Review Framework', url: '#', type: 'pdf' }
    ]
  },
  {
    title:       'APA 7th Edition Referencing Guide',
    category:    'Referencing',
    description: 'Complete guide to APA 7th edition citation style covering in-text citations, reference lists, and common examples for all source types.',
    price:       0,
    isFree:      true,
    duration:    '2 hours',
    level:       'beginner',
    status:      'published',
    imageUrl:    ''
  },
  {
    title:       'Data Analysis with SPSS',
    category:    'Statistics',
    description: 'Learn to perform statistical analysis using SPSS. Covers descriptive statistics, t-tests, ANOVA, regression, and reporting results in APA format.',
    price:       89.99,
    isFree:      false,
    duration:    '15 hours',
    level:       'intermediate',
    status:      'published',
    imageUrl:    '',
    checkoutService: 'Data Analysis'
  },
  {
    title:       'Dissertation Writing: From Proposal to Submission',
    category:    'Dissertation',
    description: 'Step-by-step guide to writing a first-class dissertation. Covers proposal writing, chapter structure, methodology, findings, and final submission.',
    price:       129.99,
    isFree:      false,
    duration:    '20 hours',
    level:       'advanced',
    status:      'published',
    imageUrl:    '',
    checkoutService: 'Dissertation'
  },
  {
    title:       'Critical Thinking & Academic Argumentation',
    category:    'Academic Skills',
    description: 'Develop your critical thinking skills and learn to construct persuasive academic arguments supported by evidence and sound reasoning.',
    price:       59.99,
    isFree:      false,
    duration:    '10 hours',
    level:       'intermediate',
    status:      'published',
    imageUrl:    ''
  }
];

const PROMO_CODES = [
  {
    code:           'WELCOME10',
    discountType:   'percentage',
    discountValue:  10,
    maxUses:        null,
    minOrderAmount: 0,
    expiresAt:      null,
    description:    'Welcome discount for all new students',
    isActive:       true
  },
  {
    code:           'STUDENT20',
    discountType:   'percentage',
    discountValue:  20,
    maxUses:        100,
    minOrderAmount: 50,
    expiresAt:      new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
    description:    '20% off orders over $50',
    isActive:       true
  },
  {
    code:           'SAVE15',
    discountType:   'fixed',
    discountValue:  15,
    maxUses:        200,
    minOrderAmount: 75,
    expiresAt:      null,
    description:    '$15 off orders over $75',
    isActive:       true
  },
  {
    code:           'FIRSTORDER',
    discountType:   'percentage',
    discountValue:  15,
    maxUses:        null,
    minOrderAmount: 30,
    expiresAt:      null,
    description:    '15% off your first order',
    isActive:       true
  }
];

const ADMIN_USER = {
  firstName: 'BAM',
  lastName:  'Admin',
  email:     process.env.ADMIN_EMAIL || 'admin@bamacademic.com',
  password:  process.env.ADMIN_PASSWORD || 'Admin@12345',
  role:      'admin',
  status:    'active'
};

// ─── Seed Function ────────────────────────────────────────────────────────────

async function seed() {
  const reset = process.argv.includes('--reset');

  logger.info('🌱 Starting database seed...');
  logger.info(`   MongoDB URI: ${process.env.MONGODB_URI?.replace(/:[^:@]+@/, ':****@')}`);

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    logger.info('✅ Connected to MongoDB');

    if (reset) {
      logger.warn('⚠️  --reset flag detected: clearing existing courses, promos...');
      await Promise.all([
        Course.deleteMany({}),
        PromoCode.deleteMany({})
      ]);
      logger.info('   Cleared courses and promo codes');
    }

    // ── Courses ──────────────────────────────────────────────────────────────
    let courseCount = 0;
    for (const courseData of COURSES) {
      const existing = await Course.findOne({ title: courseData.title });
      if (existing) {
        logger.info(`   Skipping existing course: ${courseData.title}`);
        continue;
      }
      await Course.create(courseData);
      courseCount++;
    }
    logger.info(`✅ Seeded ${courseCount} course(s)`);

    // ── Promo Codes ───────────────────────────────────────────────────────────
    let promoCount = 0;
    for (const promoData of PROMO_CODES) {
      const existing = await PromoCode.findOne({ code: promoData.code });
      if (existing) {
        logger.info(`   Skipping existing promo: ${promoData.code}`);
        continue;
      }
      await PromoCode.create(promoData);
      promoCount++;
    }
    logger.info(`✅ Seeded ${promoCount} promo code(s)`);

    // ── Admin User ─────────────────────────────────────────────────────────────
    const existingAdmin = await User.findOne({ email: ADMIN_USER.email });
    if (existingAdmin) {
      logger.info(`   Admin user already exists: ${ADMIN_USER.email}`);
    } else {
      await User.create(ADMIN_USER);
      logger.info(`✅ Created admin user: ${ADMIN_USER.email}`);
      logger.warn(`   ⚠️  Default admin password: ${ADMIN_USER.password} — CHANGE THIS IMMEDIATELY`);
    }

    logger.info('');
    logger.info('🎉 Seed complete!');
    logger.info('   Next steps:');
    logger.info('   1. Change the admin password via the admin panel');
    logger.info('   2. Update course images with real image URLs');
    logger.info('   3. Set correct checkout service names for courses');

  } catch (err) {
    logger.error('❌ Seed failed:', { error: err.message, stack: err.stack });
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    logger.info('   Disconnected from MongoDB');
  }
}

seed();
