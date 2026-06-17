/**
 * Nodemailer Email Utility
 * Supports: SMTP (Namecheap Private Email / Gmail / SendGrid SMTP)
 * Templates: order confirmation, password reset, delivery notification, welcome
 */

const nodemailer = require('nodemailer');
const logger     = require('./logger');

// ─── Transporter Factory ──────────────────────────────────────────────────────

let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;

  const config = {
    host:   process.env.SMTP_HOST   || 'mail.privateemail.com',
    port:   parseInt(process.env.SMTP_PORT || '465'),
    secure: process.env.SMTP_SECURE !== 'false',   // true = TLS (port 465)
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || ''
    },
    tls: {
      rejectUnauthorized: process.env.NODE_ENV === 'production'
    },
    pool: true,
    maxConnections: 5,
    maxMessages:    100
  };

  _transporter = nodemailer.createTransport(config);

  // Verify connection on startup (non-blocking)
  _transporter.verify((err) => {
    if (err) logger.warn('[Email] SMTP connection failed — emails disabled', { error: err.message });
    else     logger.info('[Email] SMTP connection verified ✓');
  });

  return _transporter;
}

// ─── Base Mail Options ────────────────────────────────────────────────────────

const FROM = process.env.EMAIL_FROM || '"BAM Academic" <noreply@bamacademic.com>';
const SITE_NAME = process.env.SITE_NAME || 'BAM Academic';
const SITE_URL  = process.env.SITE_URL  || 'https://bamacademic.com';

// ─── HTML Template Wrapper ────────────────────────────────────────────────────

function wrap(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
  .container { max-width: 620px; margin: 40px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.1); }
  .header { background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); padding: 32px 40px; text-align: center; }
  .header h1 { color: #f5c518; margin: 0; font-size: 24px; letter-spacing: 1px; }
  .body { padding: 36px 40px; color: #333; line-height: 1.7; }
  .body h2 { color: #1a1a2e; margin-top: 0; }
  .info-box { background: #f8f9fa; border-left: 4px solid #f5c518; padding: 16px 20px; margin: 20px 0; border-radius: 0 6px 6px 0; }
  .info-box p { margin: 4px 0; font-size: 14px; }
  .btn { display: inline-block; background: #f5c518; color: #1a1a2e; font-weight: bold; padding: 12px 28px; border-radius: 6px; text-decoration: none; margin: 20px 0; }
  .footer { background: #f8f9fa; padding: 20px 40px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #eee; }
  .footer a { color: #f5c518; text-decoration: none; }
</style>
</head>
<body>
<div class="container">
  <div class="header"><h1>${SITE_NAME}</h1></div>
  <div class="body">${bodyHtml}</div>
  <div class="footer">
    <p>© ${new Date().getFullYear()} ${SITE_NAME}. All rights reserved.</p>
    <p><a href="${SITE_URL}">${SITE_URL}</a></p>
  </div>
</div>
</body>
</html>`;
}

// ─── Core Send Function ───────────────────────────────────────────────────────

async function sendMail({ to, subject, html, text }) {
  if (!process.env.SMTP_USER) {
    logger.warn('[Email] SMTP_USER not set — skipping email send', { to, subject });
    return { skipped: true };
  }

  try {
    const info = await getTransporter().sendMail({
      from: FROM,
      to,
      subject,
      html,
      text: text || subject
    });
    logger.info('[Email] Sent successfully', { to, subject, messageId: info.messageId });
    return info;
  } catch (err) {
    logger.error('[Email] Send failed', { to, subject, error: err.message });
    throw err;  // Let caller decide whether to bubble up
  }
}

// ─── Template: Welcome / Account Created ─────────────────────────────────────

async function sendWelcome({ to, firstName }) {
  const html = wrap('Welcome to ' + SITE_NAME, `
    <h2>Welcome, ${firstName}! 🎉</h2>
    <p>Your account has been created successfully on ${SITE_NAME}.</p>
    <p>You can now place orders, track progress, and communicate directly with our team — all from your personal dashboard.</p>
    <a class="btn" href="${SITE_URL}/dashboard.html">Go to My Dashboard</a>
    <p>If you have any questions, simply reply to this email or use the contact form on our website.</p>
    <p>Best regards,<br><strong>The ${SITE_NAME} Team</strong></p>
  `);

  return sendMail({ to, subject: `Welcome to ${SITE_NAME}!`, html });
}

// ─── Template: Order Confirmation ────────────────────────────────────────────

async function sendOrderConfirmation({ to, firstName, orderNumber, serviceName, amount, dueDate }) {
  const dueDateStr = dueDate ? new Date(dueDate).toLocaleDateString('en-US', { dateStyle: 'long' }) : 'TBD';

  const html = wrap('Order Confirmed — ' + orderNumber, `
    <h2>Order Confirmed ✅</h2>
    <p>Hi ${firstName}, your order has been received and is being processed.</p>
    <div class="info-box">
      <p><strong>Order Number:</strong> ${orderNumber}</p>
      <p><strong>Service:</strong> ${serviceName}</p>
      <p><strong>Amount:</strong> $${parseFloat(amount).toFixed(2)}</p>
      <p><strong>Deadline:</strong> ${dueDateStr}</p>
    </div>
    <p>You can track your order status and communicate with our team through your dashboard.</p>
    <a class="btn" href="${SITE_URL}/dashboard.html">Track My Order</a>
    <p>Best regards,<br><strong>The ${SITE_NAME} Team</strong></p>
  `);

  return sendMail({ to, subject: `Order Confirmed: ${orderNumber}`, html });
}

// ─── Template: Order Status Update ───────────────────────────────────────────

async function sendOrderStatusUpdate({ to, firstName, orderNumber, newStatus, message }) {
  const statusEmoji = {
    pending:     '⏳',
    processing:  '🔄',
    in_review:   '🔍',
    completed:   '✅',
    delivered:   '📦',
    cancelled:   '❌',
    refunded:    '💰'
  }[newStatus] || '📋';

  const html = wrap(`Order Update — ${orderNumber}`, `
    <h2>Order Status Update ${statusEmoji}</h2>
    <p>Hi ${firstName}, there's an update on your order.</p>
    <div class="info-box">
      <p><strong>Order Number:</strong> ${orderNumber}</p>
      <p><strong>New Status:</strong> ${newStatus.replace(/_/g, ' ').toUpperCase()}</p>
      ${message ? `<p><strong>Note:</strong> ${message}</p>` : ''}
    </div>
    <a class="btn" href="${SITE_URL}/dashboard.html">View My Order</a>
    <p>Best regards,<br><strong>The ${SITE_NAME} Team</strong></p>
  `);

  return sendMail({ to, subject: `Order Update: ${orderNumber} — ${newStatus}`, html });
}

// ─── Template: Order Delivered ────────────────────────────────────────────────

async function sendOrderDelivered({ to, firstName, orderNumber, deliveryNote }) {
  const html = wrap(`Your Order is Ready — ${orderNumber}`, `
    <h2>Your Order Has Been Delivered! 📦</h2>
    <p>Hi ${firstName}, great news — your order <strong>${orderNumber}</strong> has been completed and delivered.</p>
    ${deliveryNote ? `<div class="info-box"><p><strong>Delivery Note:</strong> ${deliveryNote}</p></div>` : ''}
    <p>Please log in to your dashboard to download your files or view the delivery details.</p>
    <a class="btn" href="${SITE_URL}/dashboard.html">View Delivery</a>
    <p>We'd love to hear your feedback — please take a moment to rate this order in your dashboard.</p>
    <p>Best regards,<br><strong>The ${SITE_NAME} Team</strong></p>
  `);

  return sendMail({ to, subject: `Delivery Ready: ${orderNumber}`, html });
}

// ─── Template: Password Reset ─────────────────────────────────────────────────

async function sendPasswordReset({ to, firstName, resetToken }) {
  const resetUrl = `${SITE_URL}/reset-password.html?token=${resetToken}`;

  const html = wrap('Password Reset Request', `
    <h2>Password Reset Request 🔐</h2>
    <p>Hi ${firstName}, we received a request to reset your password.</p>
    <p>Click the button below to set a new password. This link expires in <strong>1 hour</strong>.</p>
    <a class="btn" href="${resetUrl}">Reset My Password</a>
    <p>If you did not request this, please ignore this email — your password will remain unchanged.</p>
    <p>For security, never share this link with anyone.</p>
    <p>Best regards,<br><strong>The ${SITE_NAME} Team</strong></p>
  `);

  return sendMail({ to, subject: 'Password Reset Request', html });
}

// ─── Template: New Message Notification (to Admin) ────────────────────────────

async function sendNewMessageAlert({ adminEmail, senderName, senderEmail, subject, preview }) {
  const html = wrap('New Contact Message', `
    <h2>New Message Received 📬</h2>
    <div class="info-box">
      <p><strong>From:</strong> ${senderName} (${senderEmail})</p>
      <p><strong>Subject:</strong> ${subject}</p>
      <p><strong>Preview:</strong> ${preview.substring(0, 200)}...</p>
    </div>
    <a class="btn" href="${SITE_URL}/admin.html">View in Admin Panel</a>
  `);

  return sendMail({ to: adminEmail, subject: `New Message: ${subject}`, html });
}

// ─── Template: Admin Reply to Client ─────────────────────────────────────────

async function sendAdminReply({ to, firstName, subject, replyText }) {
  const html = wrap('Reply from ' + SITE_NAME, `
    <h2>Response to Your Inquiry</h2>
    <p>Hi ${firstName}, our team has responded to your message.</p>
    <div class="info-box">
      <p><strong>Your Subject:</strong> ${subject}</p>
      <p><strong>Our Reply:</strong></p>
      <p>${replyText.replace(/\n/g, '<br>')}</p>
    </div>
    <p>If you have further questions, feel free to contact us again.</p>
    <a class="btn" href="${SITE_URL}/contact.html">Contact Us Again</a>
    <p>Best regards,<br><strong>The ${SITE_NAME} Team</strong></p>
  `);

  return sendMail({ to, subject: `Re: ${subject}`, html });
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  sendMail,
  sendWelcome,
  sendOrderConfirmation,
  sendOrderStatusUpdate,
  sendOrderDelivered,
  sendPasswordReset,
  sendNewMessageAlert,
  sendAdminReply
};
