/**
 * Course Routes
 *
 * GET    /api/v1/courses             — list published courses (public)
 * GET    /api/v1/courses/:slug       — single course by slug (public)
 * POST   /api/v1/courses             (admin) — create course
 * PUT    /api/v1/courses/:id         (admin) — full update
 * PATCH  /api/v1/courses/:id/image   (admin) — update thumbnail
 * PATCH  /api/v1/courses/:id/status  (admin) — publish/draft
 * DELETE /api/v1/courses/:id         (admin) — delete
 */

const express     = require('express');
const router      = express.Router();
const courseCtrl  = require('../controllers/courseController');
const { protect }       = require('../middleware/auth');
const { adminGuard }    = require('../middleware/adminGuard');
const { uploadCourseImage } = require('../middleware/upload');
const {
  createCourseRules,
  paginationRules,
  mongoIdParam
} = require('../utils/validators');

// Public
router.get('/',      paginationRules, courseCtrl.listCourses);
router.get('/:slug', courseCtrl.getCourse);

// Admin only
router.use(protect, adminGuard);

router.post(  '/',                   uploadCourseImage, createCourseRules, courseCtrl.createCourse);
router.put(   '/:id',                mongoIdParam('id'), courseCtrl.updateCourse);
router.patch( '/:id/image',          mongoIdParam('id'), uploadCourseImage, courseCtrl.updateCourseImage);
router.patch( '/:id/status',         mongoIdParam('id'), courseCtrl.updateCourseStatus);
router.delete('/:id',                mongoIdParam('id'), courseCtrl.deleteCourse);

module.exports = router;
