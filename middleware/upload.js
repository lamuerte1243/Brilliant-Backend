/**
 * Multer File Upload Middleware
 * Supports both disk storage (local Namecheap) and memory storage (for cloud upload).
 * Max file size: 10 MB per file, max 5 files per request.
 * Allowed types: PDF, Word, Excel, PowerPoint, images, ZIP, plain text.
 */

const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const { AppError } = require('./errorHandler');

// ─── Upload Directory ─────────────────────────────────────────────────────────

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');

// Ensure upload directory and sub-dirs exist
['orders', 'courses', 'avatars', 'misc'].forEach(sub => {
  const dir = path.join(UPLOAD_DIR, sub);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ─── Allowed MIME Types ────────────────────────────────────────────────────────

const ALLOWED_MIMES = new Set([
  // Documents
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  // Archives
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  // Text
  'text/plain',
  'text/csv'
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
  '.zip', '.rar', '.txt', '.csv'
]);

// ─── File Filter ───────────────────────────────────────────────────────────────

function fileFilter(req, file, cb) {
  const ext  = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  if (ALLOWED_MIMES.has(mime) && ALLOWED_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(new AppError(
      `File type not allowed. Allowed types: PDF, Word, Excel, PowerPoint, images, ZIP, TXT`,
      415,
      'INVALID_FILE_TYPE'
    ), false);
  }
}

// ─── Safe Filename Generator ──────────────────────────────────────────────────

function safeName(originalname) {
  const ext  = path.extname(originalname).toLowerCase();
  const base = path.basename(originalname, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .substring(0, 60);
  const ts   = Date.now();
  const rand = Math.random().toString(36).substring(2, 8);
  return `${base}_${ts}_${rand}${ext}`;
}

// ─── Disk Storage (for Namecheap VPS — files saved locally) ──────────────────

function diskStorage(subDir = 'misc') {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const dest = path.join(UPLOAD_DIR, subDir);
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      cb(null, safeName(file.originalname));
    }
  });
}

// ─── Memory Storage (for stream processing / future cloud) ───────────────────

const memoryStorage = multer.memoryStorage();

// ─── Multer Instance Factory ──────────────────────────────────────────────────

function createUploader(opts = {}) {
  const {
    storage    = 'disk',
    subDir     = 'misc',
    maxSizeMB  = 10,
    maxFiles   = 5
  } = opts;

  return multer({
    storage:  storage === 'memory' ? memoryStorage : diskStorage(subDir),
    fileFilter,
    limits: {
      fileSize:  maxSizeMB * 1024 * 1024,
      files:     maxFiles
    }
  });
}

// ─── Pre-built Upload Instances ───────────────────────────────────────────────

// Single file — any field name
const uploadSingle = (fieldName = 'file') =>
  createUploader({ subDir: 'misc' }).single(fieldName);

// Multiple files for order deliveries
const uploadOrderFiles = createUploader({ subDir: 'orders', maxFiles: 10 }).array('files', 10);

// Course image/thumbnail
const uploadCourseImage = createUploader({ subDir: 'courses', maxSizeMB: 5 }).single('image');

// Avatar
const uploadAvatar = createUploader({ subDir: 'avatars', maxSizeMB: 2 }).single('avatar');

// ─── Build Public URL Helper ──────────────────────────────────────────────────

/**
 * Convert an absolute local file path to a public-facing URL.
 * Assumes uploads are served at /uploads/* from the frontend root.
 */
function fileToUrl(localPath) {
  if (!localPath) return null;
  const rel = path.relative(UPLOAD_DIR, localPath).replace(/\\/g, '/');
  const baseUrl = process.env.SITE_URL || '';
  return `${baseUrl}/uploads/${rel}`;
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  uploadSingle,
  uploadOrderFiles,
  uploadCourseImage,
  uploadAvatar,
  createUploader,
  fileToUrl,
  UPLOAD_DIR
};
