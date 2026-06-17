/**
 * Course Controller
 * Public catalogue browsing + admin management
 */

const Course   = require('../models/Course');
const { AppError, catchAsync, validate } = require('../middleware/errorHandler');
const activity  = require('../utils/activityLogger');
const { fileToUrl } = require('../middleware/upload');

// ─── List Courses (public) ────────────────────────────────────────────────────

exports.listCourses = catchAsync(async (req, res) => {
  const page     = Math.max(1, parseInt(req.query.page)  || 1);
  const limit    = Math.min(100, parseInt(req.query.limit) || 12);
  const skip     = (page - 1) * limit;
  const search   = req.query.search?.trim();
  const category = req.query.category;
  const level    = req.query.level;
  const isFree   = req.query.free;
  const sort     = req.query.sort || '-createdAt';

  // Public: only published courses
  const filter = { status: 'published' };
  if (search) {
    filter.$or = [
      { title:       { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { category:    { $regex: search, $options: 'i' } }
    ];
  }
  if (category) filter.category = { $regex: category, $options: 'i' };
  if (level)    filter.level    = level;
  if (isFree === 'true') filter.isFree = true;
  if (isFree === 'false') { filter.isFree = false; }

  const [courses, total] = await Promise.all([
    Course.find(filter).sort(sort).skip(skip).limit(limit),
    Course.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data:    courses,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── Get Course by Slug (public) ──────────────────────────────────────────────

exports.getCourse = catchAsync(async (req, res) => {
  // Try slug first, then ID
  let course = await Course.findOne({ slug: req.params.slug, status: 'published' });
  if (!course && req.params.slug.match(/^[0-9a-fA-F]{24}$/)) {
    course = await Course.findById(req.params.slug);
  }
  if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');

  res.json({ success: true, data: course });
});

// ─── Create Course (admin) ────────────────────────────────────────────────────

exports.createCourse = catchAsync(async (req, res) => {
  validate(req);

  const {
    title, category, description, price, isFree,
    duration, level, checkoutService, materials
  } = req.body;

  let parsedMaterials = [];
  if (materials) {
    try {
      parsedMaterials = Array.isArray(materials) ? materials : JSON.parse(materials);
    } catch {
      parsedMaterials = [];
    }
  }

  const course = await Course.create({
    title:           title.trim(),
    category:        category.trim(),
    description:     description?.trim() || '',
    price:           parseFloat(price || 0),
    isFree:          isFree === true || isFree === 'true' || parseFloat(price || 0) === 0,
    duration:        duration?.trim() || '',
    level:           level || 'beginner',
    checkoutService: checkoutService?.trim() || '',
    materials:       parsedMaterials,
    imageUrl:        req.file ? fileToUrl(req.file.path) : '',
    status:          'draft'
  });

  activity.courseCreated(req, course);

  res.status(201).json({ success: true, data: course });
});

// ─── Update Course (admin) ────────────────────────────────────────────────────

exports.updateCourse = catchAsync(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');

  const allowedFields = [
    'title', 'category', 'description', 'price', 'isFree',
    'duration', 'level', 'checkoutService', 'materials', 'status'
  ];

  allowedFields.forEach(field => {
    if (req.body[field] !== undefined) {
      course[field] = req.body[field];
    }
  });

  await course.save();

  activity.courseUpdated(req, course);

  res.json({ success: true, data: course });
});

// ─── Update Course Image (admin) ──────────────────────────────────────────────

exports.updateCourseImage = catchAsync(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');

  if (!req.file) throw new AppError('No image file received', 400, 'NO_FILE');

  course.imageUrl = fileToUrl(req.file.path);
  await course.save();

  res.json({ success: true, data: course, imageUrl: course.imageUrl });
});

// ─── Update Course Status (admin) ─────────────────────────────────────────────

exports.updateCourseStatus = catchAsync(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');

  const { status } = req.body;
  if (!['draft', 'published', 'archived'].includes(status)) {
    throw new AppError('Status must be draft, published, or archived', 400, 'INVALID_STATUS');
  }

  course.status = status;
  await course.save();

  activity.courseUpdated(req, course);

  res.json({ success: true, data: course, message: `Course ${status}` });
});

// ─── Delete Course (admin) ────────────────────────────────────────────────────

exports.deleteCourse = catchAsync(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');

  await course.deleteOne();

  activity.courseDeleted(req, course);

  res.status(204).json({ success: true });
});
