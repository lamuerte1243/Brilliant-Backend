/**
 * ================================================================
 *  BRILLIANT ACADEMIC MINDS — API Server
 *  Node.js + Express + MongoDB (Mongoose)
 *  Production-ready for Namecheap cPanel / VPS hosting
 * ================================================================
 */

'use strict';

const path    = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express        = require('express');
const mongoose       = require('mongoose');
const cors           = require('cors');
const helmet         = require('helmet');
const morgan         = require('morgan');
const compression    = require('compression');
const cookieParser   = require('cookie-parser');
const mongoSanitize  = require('express-mongo-sanitize');
const rateLimit      = require('express-rate-limit');

const logger         = require('./utils/logger');
const errorHandler   = require('./middleware/errorHandler');
const { connectDB }  = require('./config/database');

// ── Route imports ──────────────────────────────────────────────────────────────
const authRoutes     = require('./routes/auth');
const userRoutes     = require('./routes/users');
const orderRoutes    = require('./routes/orders');
const courseRoutes   = require('./routes/courses');
const messageRoutes  = require('./routes/messages');
const chatRoutes     = require('./routes/chat');
const promoRoutes    = require('./routes/promos');
const uploadRoutes   = require('./routes/upload');
const adminRoutes    = require('./routes/admin');
const healthRoutes   = require('./routes/health');

// ── App ────────────────────────────────────────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 5000;
const ENV  = process.env.NODE_ENV || 'development';

// ── Connect Database ───────────────────────────────────────────────────────────
connectDB();

// ── Security Middleware ────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS — allow frontend origin(s)
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map(s => s.trim());

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (curl, mobile apps, Postman)
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return cb(null, true);
    }
    cb(new Error(`CORS policy: Origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Global rate limiter (anti-DDoS)
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' }
}));

// ── General Middleware ─────────────────────────────────────────────────────────
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(mongoSanitize());          // prevent NoSQL injection

if (ENV !== 'test') {
  app.use(morgan('combined', { stream: { write: msg => logger.http(msg.trim()) } }));
}

// ── Static uploads folder ──────────────────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── API Routes ─────────────────────────────────────────────────────────────────
const API = '/api/v1';

app.use(`${API}/health`,   healthRoutes);
app.use(`${API}/auth`,     authRoutes);
app.use(`${API}/users`,    userRoutes);
app.use(`${API}/orders`,   orderRoutes);
app.use(`${API}/courses`,  courseRoutes);
app.use(`${API}/messages`, messageRoutes);
app.use(`${API}/chat`,     chatRoutes);
app.use(`${API}/promos`,   promoRoutes);
app.use(`${API}/upload`,   uploadRoutes);
app.use(`${API}/admin`,    adminRoutes);

// ── 404 handler for unknown API routes ────────────────────────────────────────
app.use(`${API}/*`, (req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ── Serve frontend static files (optional — if hosted together) ───────────────
if (process.env.SERVE_STATIC === 'true') {
  const frontendPath = path.join(__dirname, '..'); // parent folder = site root
  app.use(express.static(frontendPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
}

// ── Global error handler ───────────────────────────────────────────────────────
app.use(errorHandler);

// ── Start server ───────────────────────────────────────────────────────────────
const server = app.listen(PORT, () => {
  logger.info(`🚀 BAM API Server running on port ${PORT} [${ENV}]`);
  logger.info(`📡 API base: http://localhost:${PORT}${API}`);
});

// ── Graceful shutdown ──────────────────────────────────────────────────────────
process.on('SIGTERM', () => {
  logger.info('SIGTERM received — shutting down gracefully');
  server.close(() => {
    mongoose.connection.close(false, () => {
      logger.info('MongoDB connection closed');
      process.exit(0);
    });
  });
});

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Promise Rejection:', err.message);
  server.close(() => process.exit(1));
});

module.exports = app; // for testing
