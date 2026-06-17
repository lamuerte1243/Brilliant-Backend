/**
 * Message Controller
 * Contact form submissions + admin reply management
 */

const Message  = require('../models/Message');
const { AppError, catchAsync, validate } = require('../middleware/errorHandler');
const emailUtil = require('../utils/email');
const activity  = require('../utils/activityLogger');
const logger    = require('../utils/logger');

// ─── Create Message (public contact form) ────────────────────────────────────

exports.createMessage = catchAsync(async (req, res) => {
  validate(req);

  const { name, email, subject, message, phone, source } = req.body;

  const msg = await Message.create({
    name:    name.trim(),
    email:   email.toLowerCase().trim(),
    subject: subject.trim(),
    message: message.trim(),
    phone:   phone?.trim() || '',
    source:  source || 'website_contact',
    userId:  req.user?._id || null,
    ipAddress: req.ip || ''
  });

  // Notify admin (non-blocking)
  const adminEmail = process.env.ADMIN_EMAIL;
  if (adminEmail) {
    emailUtil.sendNewMessageAlert({
      adminEmail,
      senderName:  msg.name,
      senderEmail: msg.email,
      subject:     msg.subject,
      preview:     msg.message
    }).catch(err => logger.warn('[Message] Admin notification email failed', { error: err.message }));
  }

  logger.info('[Message] New contact message received', { from: msg.email, subject: msg.subject });

  res.status(201).json({
    success: true,
    message: 'Your message has been received. We will get back to you within 24 hours.',
    data:    { id: msg._id }
  });
});

// ─── List Messages (admin) ────────────────────────────────────────────────────

exports.listMessages = catchAsync(async (req, res) => {
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 20);
  const skip   = (page - 1) * limit;
  const status = req.query.status;
  const search = req.query.search?.trim();
  const sort   = req.query.sort || '-createdAt';

  const filter = {};
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { name:    { $regex: search, $options: 'i' } },
      { email:   { $regex: search, $options: 'i' } },
      { subject: { $regex: search, $options: 'i' } }
    ];
  }

  const [messages, total] = await Promise.all([
    Message.find(filter).sort(sort).skip(skip).limit(limit),
    Message.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data:    messages,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── Get Single Message (admin) ───────────────────────────────────────────────

exports.getMessage = catchAsync(async (req, res) => {
  const msg = await Message.findById(req.params.id);
  if (!msg) throw new AppError('Message not found', 404, 'NOT_FOUND');

  // Mark as read if still new
  if (msg.status === 'new') {
    msg.status = 'read';
    await msg.save();
  }

  res.json({ success: true, data: msg });
});

// ─── Reply to Message (admin) ─────────────────────────────────────────────────

exports.replyMessage = catchAsync(async (req, res) => {
  validate(req);

  const msg = await Message.findById(req.params.id);
  if (!msg) throw new AppError('Message not found', 404, 'NOT_FOUND');

  const { replyText } = req.body;

  msg.adminReply  = replyText.trim();
  msg.repliedAt   = new Date();
  msg.repliedBy   = `${req.user.firstName} ${req.user.lastName}`;
  msg.status      = 'replied';
  await msg.save();

  // Send reply email to client
  await emailUtil.sendAdminReply({
    to:        msg.email,
    firstName: msg.name.split(' ')[0],
    subject:   msg.subject,
    replyText: replyText.trim()
  });

  activity.messageReplied(req, msg);

  res.json({ success: true, data: msg, message: 'Reply sent successfully' });
});

// ─── Update Message Status (admin) ───────────────────────────────────────────

exports.updateStatus = catchAsync(async (req, res) => {
  const msg = await Message.findById(req.params.id);
  if (!msg) throw new AppError('Message not found', 404, 'NOT_FOUND');

  const { status } = req.body;
  const validStatuses = ['new', 'read', 'replied', 'archived', 'spam'];
  if (!validStatuses.includes(status)) {
    throw new AppError(`Invalid status. Must be one of: ${validStatuses.join(', ')}`, 400, 'INVALID_STATUS');
  }

  msg.status = status;
  await msg.save();

  res.json({ success: true, data: msg });
});

// ─── Delete Message (admin) ───────────────────────────────────────────────────

exports.deleteMessage = catchAsync(async (req, res) => {
  const msg = await Message.findById(req.params.id);
  if (!msg) throw new AppError('Message not found', 404, 'NOT_FOUND');

  await msg.deleteOne();

  res.status(204).json({ success: true });
});
