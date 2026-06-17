/**
 * Activity Logger Utility
 * Records admin/system mutations to the ActivityLog collection.
 * Non-blocking — errors are swallowed so they never break the main request.
 */

const logger = require('./logger');

// Lazy-load model to avoid circular deps during startup
let ActivityLog;
function getModel() {
  if (!ActivityLog) ActivityLog = require('../models/ActivityLog');
  return ActivityLog;
}

/**
 * Log an admin action.
 *
 * @param {Object} opts
 * @param {string}   opts.action       - e.g. 'CREATE_ORDER', 'UPDATE_USER_STATUS'
 * @param {string}  [opts.entityType]  - e.g. 'Order', 'User', 'Course'
 * @param {string}  [opts.entityId]    - MongoDB ObjectId string
 * @param {string}  [opts.entityLabel] - Human-readable label (order number, email, etc.)
 * @param {Object}  [opts.req]         - Express request (extracts admin info, IP, UA)
 * @param {string}  [opts.adminUser]   - Admin name / email (fallback if req not given)
 * @param {string}  [opts.adminId]     - Admin MongoDB ID (fallback)
 * @param {string}  [opts.details]     - Extra context / JSON string
 * @param {string}  [opts.severity]    - 'info' | 'warning' | 'error'
 */
async function logActivity(opts) {
  const {
    action,
    entityType  = '',
    entityId    = '',
    entityLabel = '',
    req,
    adminUser   = '',
    adminId     = null,
    details     = '',
    severity    = 'info'
  } = opts;

  try {
    const Model = getModel();

    const entry = new Model({
      action,
      entityType,
      entityId:    entityId ? String(entityId) : '',
      entityLabel,
      adminUser:   req ? (req.user?.email || req.user?.firstName || 'admin') : adminUser,
      adminId:     req ? (req.user?._id  || null) : adminId,
      ipAddress:   req ? (req.ip || req.connection?.remoteAddress || '') : '',
      userAgent:   req ? (req.headers?.['user-agent'] || '') : '',
      details:     typeof details === 'object' ? JSON.stringify(details) : details,
      severity
    });

    await entry.save();
  } catch (err) {
    // Never crash the main flow over an audit log failure
    logger.error('[ActivityLog] Failed to persist log entry', {
      action,
      error: err.message
    });
  }
}

// ─── Convenience Wrappers ─────────────────────────────────────────────────────

const activity = {
  log: logActivity,

  // AUTH
  login:   (req) => logActivity({ action: 'USER_LOGIN',   entityType: 'User', entityLabel: req.user?.email, req }),
  logout:  (req) => logActivity({ action: 'USER_LOGOUT',  entityType: 'User', entityLabel: req.user?.email, req }),
  signup:  (req, email) => logActivity({ action: 'USER_SIGNUP', entityType: 'User', entityLabel: email, req }),

  // ORDERS
  orderCreated:    (req, order) => logActivity({ action: 'ORDER_CREATED',     entityType: 'Order', entityId: order._id, entityLabel: order.orderNumber, req }),
  orderUpdated:    (req, order) => logActivity({ action: 'ORDER_UPDATED',     entityType: 'Order', entityId: order._id, entityLabel: order.orderNumber, req }),
  orderDelivered:  (req, order) => logActivity({ action: 'ORDER_DELIVERED',   entityType: 'Order', entityId: order._id, entityLabel: order.orderNumber, req }),
  orderCancelled:  (req, order) => logActivity({ action: 'ORDER_CANCELLED',   entityType: 'Order', entityId: order._id, entityLabel: order.orderNumber, req, severity: 'warning' }),
  statusChanged:   (req, order, from, to) => logActivity({
    action: 'ORDER_STATUS_CHANGED', entityType: 'Order', entityId: order._id,
    entityLabel: order.orderNumber, req, details: { from, to }
  }),

  // USERS
  userUpdated:    (req, user) => logActivity({ action: 'USER_UPDATED',   entityType: 'User', entityId: user._id, entityLabel: user.email, req }),
  userSuspended:  (req, user) => logActivity({ action: 'USER_SUSPENDED', entityType: 'User', entityId: user._id, entityLabel: user.email, req, severity: 'warning' }),
  userDeleted:    (req, user) => logActivity({ action: 'USER_DELETED',   entityType: 'User', entityId: user._id, entityLabel: user.email, req, severity: 'warning' }),
  passwordReset:  (req, email) => logActivity({ action: 'PASSWORD_RESET', entityType: 'User', entityLabel: email, req }),

  // COURSES
  courseCreated: (req, course) => logActivity({ action: 'COURSE_CREATED', entityType: 'Course', entityId: course._id, entityLabel: course.title, req }),
  courseUpdated: (req, course) => logActivity({ action: 'COURSE_UPDATED', entityType: 'Course', entityId: course._id, entityLabel: course.title, req }),
  courseDeleted: (req, course) => logActivity({ action: 'COURSE_DELETED', entityType: 'Course', entityId: course._id, entityLabel: course.title, req, severity: 'warning' }),

  // PROMO CODES
  promoCreated: (req, promo) => logActivity({ action: 'PROMO_CREATED', entityType: 'PromoCode', entityId: promo._id, entityLabel: promo.code, req }),
  promoDeleted: (req, promo) => logActivity({ action: 'PROMO_DELETED', entityType: 'PromoCode', entityId: promo._id, entityLabel: promo.code, req, severity: 'warning' }),

  // MESSAGES
  messageReplied: (req, msg) => logActivity({ action: 'MESSAGE_REPLIED', entityType: 'Message', entityId: msg._id, entityLabel: msg.subject, req }),

  // SYSTEM
  systemError: (details) => logActivity({ action: 'SYSTEM_ERROR', details, severity: 'error', adminUser: 'system' })
};

module.exports = activity;
