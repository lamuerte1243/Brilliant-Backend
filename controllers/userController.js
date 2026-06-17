/**
 * User Controller
 * CRUD for user accounts (self-service + admin management)
 */

const User     = require('../models/User');
const Order    = require('../models/Order');
const { AppError, catchAsync, validate } = require('../middleware/errorHandler');
const activity = require('../utils/activityLogger');
const { fileToUrl } = require('../middleware/upload');

// ─── List All Users (admin) ───────────────────────────────────────────────────

exports.listUsers = catchAsync(async (req, res) => {
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 20);
  const skip   = (page - 1) * limit;
  const search = req.query.search?.trim();
  const role   = req.query.role;
  const status = req.query.status;
  const sort   = req.query.sort || '-createdAt';

  const filter = {};
  if (search) {
    filter.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName:  { $regex: search, $options: 'i' } },
      { email:     { $regex: search, $options: 'i' } }
    ];
  }
  if (role)   filter.role   = role;
  if (status) filter.status = status;

  const [users, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data:    users.map(u => u.toPublic()),
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

// ─── Get Single User ──────────────────────────────────────────────────────────

exports.getUser = catchAsync(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const isSelf  = req.user._id.toString() === req.params.id;

  if (!isAdmin && !isSelf) {
    throw new AppError('You can only view your own profile', 403, 'FORBIDDEN');
  }

  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  res.json({ success: true, data: user.toPublic() });
});

// ─── Update Profile ───────────────────────────────────────────────────────────

exports.updateProfile = catchAsync(async (req, res) => {
  validate(req);

  const isSelf  = req.user._id.toString() === req.params.id;
  const isAdmin = req.user.role === 'admin';

  if (!isSelf && !isAdmin) {
    throw new AppError('You can only update your own profile', 403, 'FORBIDDEN');
  }

  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  const { firstName, lastName, phone, subscribeEmail, studentRole, bio } = req.body;

  if (firstName)  user.firstName = firstName.trim();
  if (lastName)   user.lastName  = lastName.trim();
  if (phone !== undefined) user.phone = phone?.trim() || '';
  if (subscribeEmail !== undefined) user.subscribeEmail = Boolean(subscribeEmail);
  if (studentRole) user.studentRole = studentRole.trim();
  if (bio !== undefined) user.bio = bio?.trim() || '';

  // Handle avatar upload
  if (req.file) {
    user.avatarUrl = fileToUrl(req.file.path);
  }

  await user.save({ validateBeforeSave: false });

  activity.userUpdated(req, user);

  res.json({ success: true, data: user.toPublic() });
});

// ─── Change Password ──────────────────────────────────────────────────────────

exports.changePassword = catchAsync(async (req, res) => {
  validate(req);

  const isSelf = req.user._id.toString() === req.params.id;
  if (!isSelf) {
    throw new AppError('You can only change your own password', 403, 'FORBIDDEN');
  }

  const user = await User.findById(req.params.id).select('+password');
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  const { currentPassword, newPassword } = req.body;
  const valid = await user.comparePassword(currentPassword);
  if (!valid) {
    throw new AppError('Current password is incorrect', 401, 'WRONG_PASSWORD');
  }

  user.password = newPassword;
  await user.save();

  res.json({ success: true, message: 'Password updated successfully' });
});

// ─── Update User Status (admin) ───────────────────────────────────────────────

exports.updateStatus = catchAsync(async (req, res) => {
  validate(req);

  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  const { status, reason } = req.body;
  if (!status) throw new AppError('Status is required', 400, 'MISSING_FIELD');

  user.status = status;
  await user.save({ validateBeforeSave: false });

  if (status === 'suspended') {
    activity.userSuspended(req, user);
  } else {
    activity.userUpdated(req, user);
  }

  res.json({ success: true, data: user.toPublic(), message: `User status updated to ${status}` });
});

// ─── Update User Role (admin) ─────────────────────────────────────────────────

exports.updateRole = catchAsync(async (req, res) => {
  validate(req);

  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  const { role } = req.body;
  if (!role) throw new AppError('Role is required', 400, 'MISSING_FIELD');

  user.role = role;
  await user.save({ validateBeforeSave: false });

  activity.userUpdated(req, user);

  res.json({ success: true, data: user.toPublic(), message: `User role updated to ${role}` });
});

// ─── Delete User (admin — soft delete) ───────────────────────────────────────

exports.deleteUser = catchAsync(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  // Soft delete — flag as banned/deleted rather than removing
  user.status = 'banned';
  user.email  = `deleted_${Date.now()}_${user.email}`;
  await user.save({ validateBeforeSave: false });

  activity.userDeleted(req, user);

  res.status(204).json({ success: true });
});

// ─── Get User's Orders ────────────────────────────────────────────────────────

exports.getUserOrders = catchAsync(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const isSelf  = req.user._id.toString() === req.params.id;
  if (!isAdmin && !isSelf) throw new AppError('Forbidden', 403, 'FORBIDDEN');

  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  const page  = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 10);
  const skip  = (page - 1) * limit;

  const [orders, total] = await Promise.all([
    Order.find({ userId: user._id }).sort('-createdAt').skip(skip).limit(limit),
    Order.countDocuments({ userId: user._id })
  ]);

  res.json({
    success: true,
    data:    orders,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});
