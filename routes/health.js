/**
 * Health Check Route
 * GET /api/v1/health  — basic liveness check
 * GET /api/v1/health/db — database connectivity check
 */

const express  = require('express');
const mongoose = require('mongoose');
const router   = express.Router();
const { version } = require('../package.json');

// GET /api/v1/health
router.get('/', (req, res) => {
  res.json({
    success: true,
    status:  'ok',
    version,
    uptime:  Math.floor(process.uptime()),
    env:     process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// GET /api/v1/health/db
router.get('/db', async (req, res) => {
  const state = mongoose.connection.readyState;
  const stateMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  const ok = state === 1;

  res.status(ok ? 200 : 503).json({
    success: ok,
    database: {
      status: stateMap[state] || 'unknown',
      host:   mongoose.connection.host || 'N/A',
      name:   mongoose.connection.name || 'N/A'
    },
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
