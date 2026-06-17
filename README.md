# BAM Academic — Node.js Backend

Professional agency-grade REST API built with **Node.js + Express + MongoDB (Mongoose)**.  
Designed for deployment on **Namecheap VPS** (or any cPanel-managed Node.js host).

---

## 📁 Folder Structure

```
backend/
├── config/
│   ├── database.js          # MongoDB Mongoose connection
│   └── constants.js         # App-wide constants (roles, statuses, etc.)
├── controllers/
│   ├── authController.js    # signup, login, logout, forgot/reset password
│   ├── userController.js    # profile, password, admin user management
│   ├── orderController.js   # create, list, status, deliver, rate
│   ├── chatController.js    # per-order message threads
│   ├── messageController.js # contact form + admin replies
│   ├── courseController.js  # course catalogue CRUD
│   ├── promoController.js   # promo code validate + admin CRUD
│   └── adminController.js   # dashboard KPIs, analytics, activity log
├── middleware/
│   ├── auth.js              # JWT verify (protect + optionalAuth)
│   ├── adminGuard.js        # role-based access control
│   ├── errorHandler.js      # global error handler, AppError, catchAsync
│   ├── upload.js            # Multer file upload (disk storage)
│   └── rateLimiter.js       # express-rate-limit configurations
├── models/
│   ├── User.js              # bcrypt pre-save, comparePassword, toPublic
│   ├── Order.js             # auto order number, status history, delivery
│   ├── ChatMessage.js       # per-order chat messages
│   ├── Message.js           # contact form submissions
│   ├── Course.js            # course catalogue, auto-slug
│   ├── PromoCode.js         # promo codes with isValid(), calculateDiscount()
│   └── ActivityLog.js       # admin audit trail
├── routes/
│   ├── health.js            # GET /api/v1/health
│   ├── auth.js              # /api/v1/auth/*
│   ├── users.js             # /api/v1/users/*
│   ├── orders.js            # /api/v1/orders/*
│   ├── chat.js              # /api/v1/chat/*
│   ├── messages.js          # /api/v1/messages/*
│   ├── courses.js           # /api/v1/courses/*
│   ├── promos.js            # /api/v1/promos/*
│   ├── upload.js            # /api/v1/upload/*
│   └── admin.js             # /api/v1/admin/*
├── scripts/
│   └── seed.js              # seed courses, promo codes, admin user
├── utils/
│   ├── logger.js            # Winston structured logger
│   ├── email.js             # Nodemailer email templates
│   ├── validators.js        # express-validator rule sets
│   └── activityLogger.js    # activity log helper
├── logs/                    # auto-created at runtime
├── uploads/                 # auto-created at runtime
├── .env.example             # environment variables template
├── package.json
└── server.js                # Express app entry point
```

---

## 🚀 Quick Start (Local Development)

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Set Up Environment Variables
```bash
cp .env.example .env
# Edit .env with your MongoDB URI, JWT secrets, SMTP credentials
```

### 3. Seed the Database
```bash
npm run seed
```
This creates:
- 6 sample courses
- 4 promo codes (`WELCOME10`, `STUDENT20`, `SAVE15`, `FIRSTORDER`)
- Admin user (`admin@bamacademic.com` / `Admin@12345`) — **change immediately!**

### 4. Start the Server
```bash
# Development (with nodemon auto-reload)
npm run dev

# Production
npm start
```

Server starts at `http://localhost:3000`  
API base URL: `http://localhost:3000/api/v1`

---

## 🌐 API Reference

### Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/signup` | Public | Register new account |
| POST | `/api/v1/auth/login` | Public | Login, returns JWT |
| POST | `/api/v1/auth/logout` | Public | Clear refresh cookie |
| POST | `/api/v1/auth/refresh` | Public | Refresh access token |
| POST | `/api/v1/auth/forgot-password` | Public | Send reset email |
| POST | `/api/v1/auth/reset-password` | Public | Set new password |
| GET  | `/api/v1/auth/me` | 🔒 User | Current user profile |

### Orders
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/orders` | Optional | Create order (guest or auth) |
| GET  | `/api/v1/orders` | 🔒 Admin | List all orders |
| GET  | `/api/v1/orders/my` | 🔒 User | My orders |
| GET  | `/api/v1/orders/:id` | 🔒 User | Single order |
| PATCH | `/api/v1/orders/:id/status` | 🔒 Admin | Change status |
| PATCH | `/api/v1/orders/:id/deliver` | 🔒 Admin | Deliver with files |
| PATCH | `/api/v1/orders/:id/assign` | 🔒 Admin | Assign to expert |
| PATCH | `/api/v1/orders/:id/rate` | 🔒 User | Rate completed order |
| DELETE | `/api/v1/orders/:id` | 🔒 Admin | Cancel/delete |

### Chat
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET  | `/api/v1/chat/:orderId/messages` | 🔒 User | Get thread messages |
| POST | `/api/v1/chat/:orderId/messages` | 🔒 User | Send message |
| POST | `/api/v1/chat/:orderId/read` | 🔒 User | Mark as read |
| GET  | `/api/v1/chat/unread/count` | 🔒 User | Unread count |
| GET  | `/api/v1/chat/threads` | 🔒 Admin | All chat threads |

### Admin
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/admin/dashboard` | 🔒 Admin | KPI overview |
| GET | `/api/v1/admin/activity` | 🔒 Admin | Activity log |
| GET | `/api/v1/admin/stats/orders` | 🔒 Admin | Orders by status |
| GET | `/api/v1/admin/stats/revenue` | 🔒 Admin | Revenue over time |
| GET | `/api/v1/admin/stats/users` | 🔒 Admin | User growth |

> Full reference: see route files in `routes/` and controllers in `controllers/`

---

## 🖥️ Namecheap VPS Deployment Guide

### Prerequisites
- Namecheap VPS (minimum: 1 vCPU, 2 GB RAM, Ubuntu 22.04)
- Domain with DNS pointing to VPS IP
- MongoDB Atlas free cluster (or self-hosted MongoDB on the VPS)

### Step 1 — Server Setup
```bash
# Connect to your VPS via SSH
ssh root@YOUR_VPS_IP

# Update system
apt update && apt upgrade -y

# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Install PM2 (process manager) + Nginx
npm install -g pm2
apt install -y nginx

# Install MongoDB (optional — or use Atlas)
# See: https://www.mongodb.com/docs/manual/tutorial/install-mongodb-on-ubuntu/
```

### Step 2 — Upload Your Project
```bash
# On your local machine — upload project to VPS
scp -r /path/to/your/project root@YOUR_VPS_IP:/var/www/bamacademic

# Or clone from Git:
# git clone https://github.com/yourusername/bamacademic.git /var/www/bamacademic
```

### Step 3 — Install Dependencies & Configure
```bash
cd /var/www/bamacademic/backend

# Install npm packages
npm install --production

# Create .env file
cp .env.example .env
nano .env
# Fill in: MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET, SMTP_*, SITE_URL
# Set: SERVE_STATIC=true
# Set: UPLOAD_DIR=/var/www/bamacademic/uploads

# Make uploads folder writable
mkdir -p /var/www/bamacademic/uploads
chmod 755 /var/www/bamacademic/uploads

# Seed database
npm run seed
```

### Step 4 — Start with PM2
```bash
cd /var/www/bamacademic/backend

# Start app
pm2 start server.js --name bam-api

# Auto-start on reboot
pm2 startup
pm2 save

# Monitor
pm2 status
pm2 logs bam-api
```

### Step 5 — Configure Nginx Reverse Proxy
```bash
nano /etc/nginx/sites-available/bamacademic
```

Paste the following (replace `yourdomain.com`):
```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Proxy API requests to Node.js
    location /api/ {
        proxy_pass         http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Serve uploaded files
    location /uploads/ {
        alias /var/www/bamacademic/uploads/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # Serve static frontend files
    location / {
        root /var/www/bamacademic;
        try_files $uri $uri/ /index.html;
        expires 1h;
    }
}
```

```bash
# Enable site
ln -s /etc/nginx/sites-available/bamacademic /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx

# Install SSL certificate
apt install -y certbot python3-certbot-nginx
certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

### Step 6 — Security Hardening
```bash
# Firewall
ufw allow ssh
ufw allow 80
ufw allow 443
ufw enable

# Fail2ban (brute force protection)
apt install -y fail2ban
systemctl enable fail2ban

# Disable root SSH (optional but recommended)
# Edit /etc/ssh/sshd_config → PermitRootLogin no
```

---

## 🏠 Namecheap Shared/cPanel Hosting

> Note: Shared hosting has limited Node.js support. **VPS is strongly recommended** for this backend.

If your Namecheap plan supports "Node.js App" in cPanel:

1. Log into cPanel → **Node.js App** section
2. Create new app:
   - **Node.js version**: 20.x
   - **Application root**: `backend/`
   - **Application URL**: your domain
   - **Application startup file**: `server.js`
3. Set environment variables in the cPanel interface (same as `.env`)
4. Click "Run NPM Install"
5. Click "Restart" to start the app

**Important for cPanel:** Set `SERVE_STATIC=true` in env so Express serves your HTML files too.

---

## 🗄️ MongoDB Atlas Setup

1. Go to [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create free cluster (M0 — 512 MB, always free)
3. Create database user: **Database Access** → Add User
4. Whitelist your VPS IP: **Network Access** → Add IP Address
   - For VPS: add your server's IP
   - For testing: add `0.0.0.0/0` (all IPs — not for production)
5. Get connection string: **Clusters** → Connect → Connect your application
6. Paste into `MONGODB_URI` in `.env`

---

## 🔐 Security Checklist

- [ ] Change default admin password (`admin@bamacademic.com` / `Admin@12345`)
- [ ] Generate unique `JWT_SECRET` and `JWT_REFRESH_SECRET` (64+ random chars)
- [ ] Set correct `CORS_ORIGINS` (only your domain, not `*`)
- [ ] Use HTTPS (Nginx + Let's Encrypt)
- [ ] Set `NODE_ENV=production`
- [ ] Configure firewall (ufw)
- [ ] Keep `.env` out of version control (`.gitignore`)
- [ ] Enable Fail2ban
- [ ] Schedule MongoDB Atlas backups

---

## 📊 Monitoring & Logs

```bash
# PM2 real-time monitoring
pm2 monit

# View logs
pm2 logs bam-api

# Log files (Winston)
tail -f backend/logs/combined.log
tail -f backend/logs/error.log
tail -f backend/logs/http.log
```

---

## 🔧 Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | Yes | `development` | `production` or `development` |
| `PORT` | No | `3000` | Server port |
| `MONGODB_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | JWT signing secret (64+ chars) |
| `JWT_REFRESH_SECRET` | No | `JWT_SECRET` | Refresh token secret |
| `JWT_EXPIRES_IN` | No | `7d` | Access token expiry |
| `JWT_REFRESH_EXPIRES_IN` | No | `30d` | Refresh token expiry |
| `CORS_ORIGINS` | Yes | — | Comma-separated allowed origins |
| `SMTP_HOST` | No | `mail.privateemail.com` | SMTP server |
| `SMTP_PORT` | No | `465` | SMTP port |
| `SMTP_SECURE` | No | `true` | TLS (port 465) |
| `SMTP_USER` | No | — | Email address |
| `SMTP_PASS` | No | — | Email password |
| `EMAIL_FROM` | No | `noreply@...` | From address |
| `ADMIN_EMAIL` | No | — | Admin notification email |
| `SITE_NAME` | No | `BAM Academic` | Site name for emails |
| `SITE_URL` | No | — | Public URL for email links |
| `SERVE_STATIC` | No | `false` | Serve frontend from parent dir |
| `UPLOAD_DIR` | No | `./uploads` | File upload directory |
| `LOG_LEVEL` | No | `info` | Winston log level |

---

## 🆘 Troubleshooting

**Server won't start:**
```bash
pm2 logs bam-api --lines 50
# Check for missing .env variables or MongoDB connection errors
```

**MongoDB connection failed:**
- Check Atlas IP whitelist includes your VPS IP
- Verify `MONGODB_URI` format in `.env`
- Check Atlas cluster is not paused (free tiers pause after 60 days idle)

**Emails not sending:**
- Verify SMTP credentials in `.env`
- Namecheap Private Email: use port 465 (SSL) or 587 (TLS)
- Check spam folder for test emails
- Run: `node -e "require('./utils/email').sendMail({to:'test@example.com',subject:'test',html:'test'})"`

**413 Request Too Large:**
- Default max upload: 10 MB
- Check `UPLOAD_DIR` is writable
- Increase Nginx `client_max_body_size` if needed: `client_max_body_size 20M;`

**CORS errors from frontend:**
- Ensure `CORS_ORIGINS` includes your exact frontend URL with protocol
- Check `js/api-config.js` is pointing to the correct backend URL
