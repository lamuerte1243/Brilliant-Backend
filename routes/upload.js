/**
 * File Upload Routes
 *
 * POST /api/v1/upload/order-files   (admin) — upload deliverable files for an order
 * POST /api/v1/upload/course-image  (admin) — upload course thumbnail
 * POST /api/v1/upload/avatar        (auth)  — upload own avatar
 * POST /api/v1/upload/misc          (admin) — general file upload
 */

const express  = require('express');
const router   = express.Router();
const { protect }    = require('../middleware/auth');
const { adminGuard } = require('../middleware/adminGuard');
const { uploadLimiter } = require('../middleware/rateLimiter');
const {
  uploadOrderFiles,
  uploadCourseImage,
  uploadAvatar,
  uploadSingle,
  fileToUrl
} = require('../middleware/upload');
const { AppError, catchAsync } = require('../middleware/errorHandler');

// Helper — respond with file URL(s)
function fileResponse(req, res) {
  const files = req.files || (req.file ? [req.file] : []);
  if (!files.length) throw new AppError('No file received', 400, 'NO_FILE');

  const urls = files.map(f => ({
    filename:    f.filename,
    originalName: f.originalname,
    size:        f.size,
    mimeType:    f.mimetype,
    url:         fileToUrl(f.path)
  }));

  res.status(201).json({
    success: true,
    message: `${urls.length} file(s) uploaded`,
    files:   urls
  });
}

// All upload routes require auth + rate limiting
router.use(protect, uploadLimiter);

router.post('/order-files', adminGuard, (req, res, next) => {
  uploadOrderFiles(req, res, (err) => {
    if (err) return next(err);
    fileResponse(req, res);
  });
});

router.post('/course-image', adminGuard, (req, res, next) => {
  uploadCourseImage(req, res, (err) => {
    if (err) return next(err);
    fileResponse(req, res);
  });
});

router.post('/avatar', (req, res, next) => {
  uploadAvatar(req, res, (err) => {
    if (err) return next(err);
    fileResponse(req, res);
  });
});

router.post('/misc', adminGuard, (req, res, next) => {
  uploadSingle('file')(req, res, (err) => {
    if (err) return next(err);
    fileResponse(req, res);
  });
});

module.exports = router;
