/**
 * Admin Controller
 * Dashboard KPIs, analytics aggregations, activity log
 */

const Order       = require('../models/Order');
const User        = require('../models/User');
const Message     = require('../models/Message');
const ChatMessage = require('../models/ChatMessage');
const ActivityLog = require('../models/ActivityLog');
const { catchAsync } = require('../middleware/errorHandler');

// ─── Dashboard Overview ───────────────────────────────────────────────────────

exports.getDashboard = catchAsync(async (req, res) => {
  const now      = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfWeek  = new Date(now); startOfWeek.setDate(now.getDate() - 7);

  const [
    totalOrders,
    newOrdersThisMonth,
    pendingOrders,
    processingOrders,
    completedOrders,
    totalUsers,
    newUsersThisMonth,
    unreadMessages,
    revenueAgg,
    revenueThisMonth,
    recentOrders,
    recentUsers
  ] = await Promise.all([
    Order.countDocuments(),
    Order.countDocuments({ createdAt: { $gte: startOfMonth } }),
    Order.countDocuments({ status: 'pending' }),
    Order.countDocuments({ status: { $in: ['processing', 'in_review'] } }),
    Order.countDocuments({ status: { $in: ['completed', 'delivered'] } }),
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'student', createdAt: { $gte: startOfMonth } }),
    Message.countDocuments({ status: 'new' }),

    // Total revenue (all time)
    Order.aggregate([
      { $match: { status: { $in: ['completed', 'delivered', 'processing', 'in_review'] } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]),

    // Revenue this month
    Order.aggregate([
      {
        $match: {
          status:    { $in: ['completed', 'delivered', 'processing'] },
          createdAt: { $gte: startOfMonth }
        }
      },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]),

    Order.find().sort('-createdAt').limit(5).select('orderNumber clientName serviceName amount status createdAt'),
    User.find({ role: 'student' }).sort('-createdAt').limit(5).select('firstName lastName email createdAt')
  ]);

  res.json({
    success: true,
    data: {
      orders: {
        total:           totalOrders,
        newThisMonth:    newOrdersThisMonth,
        pending:         pendingOrders,
        processing:      processingOrders,
        completed:       completedOrders
      },
      users: {
        total:        totalUsers,
        newThisMonth: newUsersThisMonth
      },
      revenue: {
        allTime:    parseFloat((revenueAgg[0]?.total || 0).toFixed(2)),
        thisMonth:  parseFloat((revenueThisMonth[0]?.total || 0).toFixed(2))
      },
      messages: {
        unread: unreadMessages
      },
      recentOrders,
      recentUsers
    }
  });
});

// ─── Activity Log ──────────────────────────────────────────────────────────────

exports.getActivity = catchAsync(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 20);
  const skip  = (page - 1) * limit;
  const severity  = req.query.severity;
  const entityType = req.query.entityType;

  const filter = {};
  if (severity)   filter.severity   = severity;
  if (entityType) filter.entityType = entityType;

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter).sort('-createdAt').skip(skip).limit(limit),
    ActivityLog.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data:    logs,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── Order Stats by Status ────────────────────────────────────────────────────

exports.getOrderStats = catchAsync(async (req, res) => {
  const stats = await Order.aggregate([
    {
      $group: {
        _id:   '$status',
        count: { $sum: 1 },
        value: { $sum: '$amount' }
      }
    },
    { $sort: { count: -1 } }
  ]);

  res.json({ success: true, data: stats });
});

// ─── Revenue Stats by Period ──────────────────────────────────────────────────

exports.getRevenueStats = catchAsync(async (req, res) => {
  const months = parseInt(req.query.months) || 6;

  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);
  startDate.setDate(1);
  startDate.setHours(0, 0, 0, 0);

  const stats = await Order.aggregate([
    {
      $match: {
        status:    { $in: ['completed', 'delivered', 'processing'] },
        createdAt: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: {
          year:  { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        revenue:    { $sum: '$amount' },
        orderCount: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);

  res.json({ success: true, data: stats });
});

// ─── User Growth Stats ─────────────────────────────────────────────────────────

exports.getUserStats = catchAsync(async (req, res) => {
  const months = parseInt(req.query.months) || 6;

  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);
  startDate.setDate(1);

  const stats = await User.aggregate([
    {
      $match: {
        role:      'student',
        createdAt: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: {
          year:  { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        newUsers: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);

  res.json({ success: true, data: stats });
});
