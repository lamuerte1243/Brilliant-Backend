/**
 * Chat Controller
 * Per-order threaded messaging between clients and admin/expert
 */

const ChatMessage = require('../models/ChatMessage');
const Order       = require('../models/Order');
const { AppError, catchAsync, validate } = require('../middleware/errorHandler');
const { fileToUrl } = require('../middleware/upload');

// ─── Helper: verify user can access order chat ────────────────────────────────

async function authoriseOrderChat(orderId, user) {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  const isAdmin = user.role === 'admin' || user.role === 'expert' || user.role === 'support';
  const isOwner = order.userId?.toString() === user._id.toString()
                  || order.clientEmail === user.email;

  if (!isAdmin && !isOwner) {
    throw new AppError('You do not have access to this chat thread', 403, 'FORBIDDEN');
  }

  return order;
}

// ─── GET messages ──────────────────────────────────────────────────────────────

exports.getMessages = catchAsync(async (req, res) => {
  const { orderId } = req.params;
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 50);
  const skip  = (page - 1) * limit;

  await authoriseOrderChat(orderId, req.user);

  const [messages, total] = await Promise.all([
    ChatMessage.find({ orderId })
      .sort('createdAt')
      .skip(skip)
      .limit(limit),
    ChatMessage.countDocuments({ orderId })
  ]);

  res.json({
    success: true,
    data:    messages,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── POST — send message ──────────────────────────────────────────────────────

exports.sendMessage = catchAsync(async (req, res) => {
  validate(req);

  const { orderId } = req.params;
  const order = await authoriseOrderChat(orderId, req.user);

  const { message, messageType = 'text' } = req.body;

  // Build attachments array if file was uploaded
  const attachments = [];
  if (req.file) {
    attachments.push({
      fileName:  req.file.originalname,
      fileUrl:   fileToUrl(req.file.path),
      fileSize:  req.file.size,
      mimeType:  req.file.mimetype
    });
  }

  const senderRole = req.user.role === 'student' ? 'client' : req.user.role;

  const chatMsg = await ChatMessage.create({
    orderId:     order._id,
    orderNumber: order.orderNumber,
    userId:      req.user._id,
    senderRole,
    senderName:  `${req.user.firstName} ${req.user.lastName}`,
    senderEmail: req.user.email,
    message:     message.trim(),
    messageType,
    attachments
  });

  res.status(201).json({ success: true, data: chatMsg });
});

// ─── POST — mark messages as read ─────────────────────────────────────────────

exports.markRead = catchAsync(async (req, res) => {
  const { orderId } = req.params;
  await authoriseOrderChat(orderId, req.user);

  await ChatMessage.updateMany(
    {
      orderId,
      'readBy.userId': { $ne: req.user._id }  // not already read by this user
    },
    {
      $push: { readBy: { userId: req.user._id, readAt: new Date() } },
      $set:  { isRead: true }
    }
  );

  res.json({ success: true, message: 'Messages marked as read' });
});

// ─── GET — unread count for current user ─────────────────────────────────────

exports.unreadCount = catchAsync(async (req, res) => {
  const isAdmin = ['admin', 'expert', 'support'].includes(req.user.role);

  let count;
  if (isAdmin) {
    // Admin sees unread messages sent by clients
    count = await ChatMessage.countDocuments({
      senderRole: 'client',
      'readBy.userId': { $ne: req.user._id }
    });
  } else {
    // Client sees unread messages sent by admin/expert
    // Find client's order IDs first
    const clientOrders = await Order.find({
      $or: [
        { userId: req.user._id },
        { clientEmail: req.user.email }
      ]
    }).select('_id');

    const orderIds = clientOrders.map(o => o._id);

    count = await ChatMessage.countDocuments({
      orderId:    { $in: orderIds },
      senderRole: { $ne: 'client' },
      'readBy.userId': { $ne: req.user._id }
    });
  }

  res.json({ success: true, unreadCount: count });
});

// ─── GET — list all active chat threads (admin) ───────────────────────────────

exports.listThreads = catchAsync(async (req, res) => {
  // Get distinct orderIds with recent messages
  const threads = await ChatMessage.aggregate([
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id:         '$orderId',
        orderNumber: { $first: '$orderNumber' },
        lastMessage: { $first: '$message' },
        lastSender:  { $first: '$senderName' },
        lastSenderRole: { $first: '$senderRole' },
        lastAt:      { $first: '$createdAt' },
        unreadCount: {
          $sum: {
            $cond: [
              { $and: [
                { $eq: ['$senderRole', 'client'] },
                { $not: { $in: [req.user._id, '$readBy.userId'] } }
              ]},
              1, 0
            ]
          }
        }
      }
    },
    { $sort: { lastAt: -1 } },
    { $limit: 50 }
  ]);

  res.json({ success: true, data: threads });
});
