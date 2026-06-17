/**
 * MongoDB connection manager using Mongoose
 * Supports MongoDB Atlas (cloud) and local MongoDB
 */

'use strict';

const mongoose = require('mongoose');
const logger   = require('../utils/logger');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    logger.error('MONGODB_URI is not defined in environment variables');
    process.exit(1);
  }

  const options = {
    // Modern Mongoose v8 — most options are defaults now
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    family: 4,            // Use IPv4, skip trying IPv6
    maxPoolSize: 10,      // Max connection pool size
    minPoolSize: 2,
  };

  try {
    const conn = await mongoose.connect(uri, options);
    logger.info(`✅ MongoDB connected: ${conn.connection.host} / ${conn.connection.name}`);
  } catch (err) {
    logger.error(`❌ MongoDB connection failed: ${err.message}`);
    process.exit(1);
  }

  // Connection event listeners
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected — attempting reconnect…');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB error:', err.message);
  });
};

module.exports = { connectDB };
