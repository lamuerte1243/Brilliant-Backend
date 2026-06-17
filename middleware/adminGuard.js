/**
 * Role-Based Access Control Middleware
 * Must be used AFTER protect middleware (requires req.user).
 *
 * Usage examples:
 *   router.use(protect, adminGuard)              // admin only
 *   router.use(protect, requireRole('expert'))   // expert only
 *   router.use(protect, requireRole('admin','support')) // admin OR support
 */

const { AppError } = require('./errorHandler');
const logger = require('../utils/logger');

// ─── Admin Guard (shortcut for role: admin) ───────────────────────────────────

function adminGuard(req, res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }

  if (req.user.role !== 'admin') {
    logger.security('Non-admin tried to access admin route', {
      userId: req.user._id,
      email:  req.user.email,
      role:   req.user.role,
      path:   req.originalUrl
    });
    return next(new AppError('Admin access required', 403, 'FORBIDDEN'));
  }

  next();
}

// ─── Flexible Role Guard ───────────────────────────────────────────────────────

/**
 * Allow one or more roles.
 * @param {...string} roles - Any of: 'admin', 'expert', 'support', 'student'
 */
function requireRole(...roles) {
  return function(req, res, next) {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    if (!roles.includes(req.user.role)) {
      logger.security('Insufficient role for route', {
        userId:    req.user._id,
        userRole:  req.user.role,
        required:  roles,
        path:      req.originalUrl
      });
      return next(
        new AppError(
          `Access denied. Required role(s): ${roles.join(', ')}`,
          403,
          'FORBIDDEN'
        )
      );
    }

    next();
  };
}

// ─── Owner or Admin Guard ─────────────────────────────────────────────────────

/**
 * Allow access if the user is the owner of the resource OR an admin.
 * Requires resource to be loaded into req.resource (by the route handler before guard).
 * Compares req.resource.userId with req.user._id.
 *
 * Usage:
 *   router.get('/:id', protect, loadOrderMiddleware, ownerOrAdmin, controller)
 */
function ownerOrAdmin(req, res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }

  if (req.user.role === 'admin') return next();

  if (!req.resource) {
    return next(new AppError('Resource not loaded for ownership check', 500, 'INTERNAL_ERROR'));
  }

  const ownerId = req.resource.userId?.toString() || req.resource._id?.toString();
  const userId  = req.user._id.toString();

  if (ownerId !== userId) {
    logger.security('User tried to access resource they do not own', {
      userId,
      resourceId: ownerId,
      path: req.originalUrl
    });
    return next(new AppError('You do not have permission to access this resource', 403, 'FORBIDDEN'));
  }

  next();
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = { adminGuard, requireRole, ownerOrAdmin };
