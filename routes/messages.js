/**
 * Contact Message Routes
 *
 * POST /api/v1/messages              — submit contact form (public)
 * GET  /api/v1/messages              (admin) — list all messages
 * GET  /api/v1/messages/:id          (admin) — single message
 * PATCH /api/v1/messages/:id/reply   (admin) — reply to message
 * PATCH /api/v1/messages/:id/status  (admin) — update status (read/archived)
 * DELETE /api/v1/messages/:id        (admin) — delete message
 */

const express    = require('express');
const router     = express.Router();
const msgCtrl    = require('../controllers/messageController');
const { protect }    = require('../middleware/auth');
const { adminGuard } = require('../middleware/adminGuard');
const { contactLimiter } = require('../middleware/rateLimiter');
const {
  contactMessageRules,
  replyMessageRules,
  paginationRules,
  mongoIdParam
} = require('../utils/validators');

// Public — submit contact form (rate-limited)
router.post('/', contactLimiter, contactMessageRules, msgCtrl.createMessage);

// Admin only from here
router.use(protect, adminGuard);

router.get('/',    paginationRules, msgCtrl.listMessages);
router.get('/:id', mongoIdParam('id'), msgCtrl.getMessage);
router.patch('/:id/reply',  mongoIdParam('id'), replyMessageRules, msgCtrl.replyMessage);
router.patch('/:id/status', mongoIdParam('id'), msgCtrl.updateStatus);
router.delete('/:id', mongoIdParam('id'), msgCtrl.deleteMessage);

module.exports = router;
