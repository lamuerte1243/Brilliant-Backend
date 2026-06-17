/**
 * Chat Routes — per-order messaging threads
 *
 * GET  /api/v1/chat/:orderId/messages   — fetch messages for an order
 * POST /api/v1/chat/:orderId/messages   — send a message
 * POST /api/v1/chat/:orderId/read       — mark messages as read
 * GET  /api/v1/chat/unread/count        — unread count for current user
 */

const express   = require('express');
const router    = express.Router();
const chatCtrl  = require('../controllers/chatController');
const { protect }    = require('../middleware/auth');
const { adminGuard } = require('../middleware/adminGuard');
const { chatMessageRules } = require('../utils/validators');
const { uploadSingle }     = require('../middleware/upload');

// All chat routes require authentication
router.use(protect);

// Unread count (must come before /:orderId to avoid param clash)
router.get('/unread/count', chatCtrl.unreadCount);

// Admin — all active chat threads
router.get('/threads', adminGuard, chatCtrl.listThreads);

// Per-order chat
router.get( '/:orderId/messages', chatCtrl.getMessages);
router.post('/:orderId/messages', uploadSingle('attachment'), chatMessageRules, chatCtrl.sendMessage);
router.post('/:orderId/read',     chatCtrl.markRead);

module.exports = router;
