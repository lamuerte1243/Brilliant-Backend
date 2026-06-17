/**
 * Order Controller
 * Full lifecycle: create → assign → process → deliver → rate
 */

const Order    = require('../models/Order');
const User     = require('../models/User');
const { AppError, catchAsync, validate } = require('../middleware/errorHandler');
const emailUtil = require('../utils/email');
const activity  = require('../utils/activityLogger');
const { fileToUrl } = require('../middleware/upload');
const logger   = require('../utils/logger');

// ─── Create Order ─────────────────────────────────────────────────────────────

exports.createOrder = catchAsync(async (req, res) => {
  validate(req);

  const {
    clientName, clientEmail, clientPhone,
    serviceName, serviceType,
    amount, basePrice, urgencyFee, discount,
    promoCode, promoDiscount,
    urgency, requirements,
    dueDate, paymentMethod, paymentReference,
    userId: bodyUserId
  } = req.body;

  // Link to user account if authenticated or if userId provided
  const linkedUserId = req.user?._id || bodyUserId || null;

  const order = await Order.create({
    userId:       linkedUserId,
    clientName:   clientName.trim(),
    clientEmail:  clientEmail.toLowerCase().trim(),
    clientPhone:  clientPhone?.trim() || '',
    serviceName:  serviceName.trim(),
    serviceType:  serviceType.trim(),
    amount:       parseFloat(amount),
    basePrice:    parseFloat(basePrice || amount),
    urgencyFee:   parseFloat(urgencyFee || 0),
    discount:     parseFloat(discount || 0),
    promoCode:    promoCode?.toUpperCase().trim() || '',
    promoDiscount:parseFloat(promoDiscount || 0),
    urgency:      urgency || 'standard',
    requirements: requirements.trim(),
    dueDate:      dueDate ? new Date(dueDate) : null,
    paymentMethod: paymentMethod || 'other',
    paymentReference: paymentReference?.trim() || '',
    status: 'pending'
  });

  // Update user stats (non-blocking)
  if (linkedUserId) {
    User.findByIdAndUpdate(linkedUserId, {
      $inc: { totalOrders: 1, totalSpent: order.amount }
    }).catch(() => {});
  }

  // Send order confirmation email (non-blocking)
  emailUtil.sendOrderConfirmation({
    to:          order.clientEmail,
    firstName:   order.clientName.split(' ')[0],
    orderNumber: order.orderNumber,
    serviceName: order.serviceName,
    amount:      order.amount,
    dueDate:     order.dueDate
  }).catch(err => logger.warn('[Order] Confirmation email failed', { error: err.message }));

  activity.orderCreated(req, order);
  logger.info('[Order] New order created', { orderNumber: order.orderNumber, amount: order.amount });

  res.status(201).json({ success: true, data: order });
});

// ─── List All Orders (admin) ──────────────────────────────────────────────────

exports.listOrders = catchAsync(async (req, res) => {
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 20);
  const skip   = (page - 1) * limit;
  const search = req.query.search?.trim();
  const status = req.query.status;
  const sort   = req.query.sort || '-createdAt';

  const filter = {};
  if (search) {
    filter.$or = [
      { orderNumber:  { $regex: search, $options: 'i' } },
      { clientName:   { $regex: search, $options: 'i' } },
      { clientEmail:  { $regex: search, $options: 'i' } },
      { serviceName:  { $regex: search, $options: 'i' } }
    ];
  }
  if (status) filter.status = status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort(sort).skip(skip).limit(limit).populate('userId', 'firstName lastName email'),
    Order.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data:    orders,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── My Orders (authenticated user) ──────────────────────────────────────────

exports.myOrders = catchAsync(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 10);
  const skip  = (page - 1) * limit;

  // Match by userId OR by clientEmail (covers guest orders later linked)
  const filter = {
    $or: [
      { userId:       req.user._id },
      { clientEmail:  req.user.email }
    ]
  };

  const [orders, total] = await Promise.all([
    Order.find(filter).sort('-createdAt').skip(skip).limit(limit),
    Order.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data:    orders,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── Get Single Order ─────────────────────────────────────────────────────────

exports.getOrder = catchAsync(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('userId', 'firstName lastName email');
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  const isAdmin = req.user.role === 'admin';
  const isOwner = order.userId?._id?.toString() === req.user._id.toString()
                  || order.clientEmail === req.user.email;

  if (!isAdmin && !isOwner) {
    throw new AppError('You do not have permission to view this order', 403, 'FORBIDDEN');
  }

  res.json({ success: true, data: order });
});

// ─── Update Order Status (admin) ──────────────────────────────────────────────

exports.updateStatus = catchAsync(async (req, res) => {
  validate(req);

  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  const oldStatus = order.status;
  const { status, note } = req.body;

  order.status = status;
  if (status === 'completed' && !order.completedDate) order.completedDate = new Date();

  await order.save();

  // Notify client (non-blocking)
  emailUtil.sendOrderStatusUpdate({
    to:          order.clientEmail,
    firstName:   order.clientName.split(' ')[0],
    orderNumber: order.orderNumber,
    newStatus:   status,
    message:     note || ''
  }).catch(err => logger.warn('[Order] Status email failed', { error: err.message }));

  activity.statusChanged(req, order, oldStatus, status);

  res.json({ success: true, data: order, message: `Order status updated to ${status}` });
});

// ─── Deliver Order (admin) ────────────────────────────────────────────────────

exports.deliverOrder = catchAsync(async (req, res) => {
  validate(req);

  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  const { deliveryNote, deliveryFiles: bodyFiles } = req.body;

  // Uploaded files via multer
  const uploadedFiles = (req.files || []).map(f => ({
    fileName:    f.originalname,
    fileUrl:     fileToUrl(f.path),
    fileSize:    f.size,
    mimeType:    f.mimetype
  }));

  // URL-only files from body (client-provided links)
  let parsedBodyFiles = [];
  if (bodyFiles) {
    try {
      parsedBodyFiles = Array.isArray(bodyFiles) ? bodyFiles : JSON.parse(bodyFiles);
    } catch {
      parsedBodyFiles = [];
    }
  }

  order.deliveryNote  = deliveryNote.trim();
  order.deliveryFiles = [...order.deliveryFiles, ...uploadedFiles, ...parsedBodyFiles];
  order.deliveryDate  = new Date();
  order.status        = 'delivered';

  await order.save();

  // Notify client
  emailUtil.sendOrderDelivered({
    to:          order.clientEmail,
    firstName:   order.clientName.split(' ')[0],
    orderNumber: order.orderNumber,
    deliveryNote: order.deliveryNote
  }).catch(err => logger.warn('[Order] Delivery email failed', { error: err.message }));

  activity.orderDelivered(req, order);

  res.json({ success: true, data: order, message: 'Order delivered successfully' });
});

// ─── Assign Order (admin) ─────────────────────────────────────────────────────

exports.assignOrder = catchAsync(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  const { assignedTo } = req.body;
  if (!assignedTo?.trim()) throw new AppError('assignedTo is required', 400, 'MISSING_FIELD');

  order.assignedTo = assignedTo.trim();
  if (order.status === 'pending') order.status = 'processing';
  await order.save();

  activity.orderUpdated(req, order);

  res.json({ success: true, data: order, message: `Order assigned to ${order.assignedTo}` });
});

// ─── Update Admin Notes ───────────────────────────────────────────────────────

exports.updateNotes = catchAsync(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  const { adminNotes } = req.body;
  order.adminNotes = adminNotes?.trim() || '';
  await order.save();

  res.json({ success: true, data: order });
});

// ─── Rate Order (client) ──────────────────────────────────────────────────────

exports.rateOrder = catchAsync(async (req, res) => {
  validate(req);

  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  // Verify owner
  const isOwner = order.userId?.toString() === req.user._id.toString()
                  || order.clientEmail === req.user.email;
  if (!isOwner) throw new AppError('You cannot rate this order', 403, 'FORBIDDEN');

  if (!['completed', 'delivered'].includes(order.status)) {
    throw new AppError('You can only rate completed or delivered orders', 400, 'ORDER_NOT_COMPLETE');
  }

  const { rating, review } = req.body;
  order.rating = parseInt(rating);
  if (review) order.review = review.trim();
  await order.save();

  res.json({ success: true, data: order, message: 'Thank you for your rating!' });
});

// ─── Delete Order (admin — soft delete) ──────────────────────────────────────

exports.deleteOrder = catchAsync(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

  order.status = 'cancelled';
  order.adminNotes = (order.adminNotes || '') + '\n[DELETED by admin]';
  await order.save();

  activity.orderCancelled(req, order);

  res.status(204).json({ success: true });
});
