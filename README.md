# Loan Tracker — Full-Stack Loan Management System

A professional financial management application for managing borrowers, loans, payments, interest calculations, and financial reporting.

## 🏗️ Architecture Overview

```
loan-tracker/
├── frontend/                 # Client-side application
│   ├── index.html           # Entry point (auth redirect)
│   ├── login.html           # Authentication page
│   ├── dashboard.html       # Financial dashboard with charts
│   ├── borrowers.html       # Borrower management
│   ├── loans.html           # Loan management
│   ├── loan-details.html    # Loan details with schedule & payments
│   ├── payments.html        # Payment management
│   ├── reports.html         # Financial reports & analytics
│   ├── settings.html        # System settings & profile
│   ├── css/
│   │   ├── style.css        # Main stylesheet (light/dark, i18n)
│   │   └── responsive.css   # Mobile/tablet/desktop breakpoints
│   └── js/
│       ├── i18n.js          # Khmer/English translations
│       ├── api.js           # API client (fetch + JWT auth)
│       ├── ui.js            # Shared UI components (toasts, modals, theme)
│       ├── auth.js          # Auth helpers
│       ├── dashboard.js     # Dashboard logic + Chart.js
│       ├── borrowers.js     # Borrower CRUD
│       ├── loans.js         # Loan CRUD
│       ├── loanDetails.js   # Loan detail view + payment recording
│       ├── payments.js      # Payment list + reverse
│       ├── reports.js       # Reports + CSV export
│       └── settings.js      # Settings + audit logs
├── backend/                  # Express.js REST API
│   ├── server.js            # Entry point + middleware stack
│   ├── config/
│   │   └── database.js      # PostgreSQL pool (pg)
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── borrowerController.js
│   │   ├── loanController.js
│   │   ├── paymentController.js
│   │   ├── reportController.js
│   │   └── settingsController.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── borrowers.js
│   │   ├── loans.js
│   │   ├── payments.js
│   │   ├── reports.js
│   │   └── settings.js
│   ├── middleware/
│   │   ├── auth.js          # JWT verify + role authorization
│   │   ├── validation.js    # express-validator rules
│   │   └── errorHandler.js  # Global error handling
│   ├── services/
│   │   ├── loanCalculator.js    # Decimal.js financial math
│   │   └── idGenerator.js       # Unique ID generation
│   ├── utils/
│   │   ├── logger.js        # Winston logger
│   │   └── audit.js         # Audit logging helper
│   ├── migrations/
│   │   ├── 001_create_tables.sql  # Full schema
│   │   ├── run.js           # Migration runner
│   │   └── seed.js          # Dev seed data
│   ├── .env.example         # Environment template
│   └── package.json
└── README.md
```

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ and **npm**
- **PostgreSQL** 14+
- **Git** (optional)

### 1. Database Setup
```sql
-- Connect as superuser and create database/user
CREATE DATABASE loan_tracker;
CREATE USER loan_user WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE loan_tracker TO loan_user;
```

### 2. Backend Configuration
```bash
cd backend
cp .env.example .env
# Edit .env with your database credentials and JWT secret
```

Required `.env` variables:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=loan_tracker
DB_USER=loan_user
DB_PASSWORD=your_secure_password

JWT_SECRET=your_32_char_random_string
JWT_EXPIRES_IN=24h
JWT_REFRESH_EXPIRES_IN=7d

PORT=3000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

### 3. Install & Migrate
```bash
cd backend
npm install
npm run migrate      # Creates all tables
npm run seed         # Optional: inserts demo users + sample data
```

### 4. Start Development Server
```bash
npm run dev          # Runs on http://localhost:3000 with nodemon
# OR
npm start            # Production mode
```

The Express server serves the `frontend/` folder statically, so the app is available at `http://localhost:3000` immediately.

### 5. Login
- **Admin**: `admin` / `admin123`
- **Staff**: `staff` / `admin123`

## 📚 API Documentation

Base URL: `http://localhost:3000/api`

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register user (admin only in production) |
| POST | `/auth/login` | Login → returns JWT + refresh token |
| POST | `/auth/logout` | Logout |
| POST | `/auth/refresh-token` | Get new access token |
| GET | `/auth/me` | Current user profile |
| PUT | `/auth/profile` | Update profile |
| POST | `/auth/change-password` | Change password |
| POST | `/auth/forgot-password` | Request password reset |

### Borrowers
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/borrowers` | List (pagination, search, sort) |
| GET | `/borrowers/:id` | Single borrower + loan history |
| POST | `/borrowers` | Create borrower |
| PUT | `/borrowers/:id` | Update borrower |
| DELETE | `/borrowers/:id` | Delete (if no active loans) |

### Loans
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/loans` | List (filters: status, currency, borrower, dates) |
| GET | `/loans/borrower/:borrowerId` | Loans for a borrower |
| GET | `/loans/:id` | Loan + schedule + payments |
| POST | `/loans` | Create loan (generates schedule) |
| PUT | `/loans/:id` | Update (locked if payments exist) |
| DELETE | `/loans/:id` | Archive or delete |

### Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/payments` | List (filters: loan, borrower, dates, method) |
| GET | `/payments/:id` | Single payment |
| POST | `/payments` | Record payment (allocates to schedule) |
| PUT | `/payments/:id` | Update payment (re-allocates) |
| POST | `/payments/:id/reverse` | Reverse payment (admin) |
| DELETE | `/payments/:id` | Hard delete (admin) |

### Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/reports/dashboard` | Dashboard stats + charts data |
| GET | `/reports/loans` | Loans report |
| GET | `/reports/payments` | Payments report |
| GET | `/reports/outstanding` | Outstanding balances |
| GET | `/reports/interest-income` | Interest income |
| GET | `/reports/overdue` | Overdue loans |
| GET | `/reports/borrowers` | Borrower summary |

### Settings (admin)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/settings` | All settings |
| GET | `/settings/currencies` | Currency list |
| GET | `/settings/currencies/exchange-rates` | Exchange rates |
| POST | `/settings/currencies/exchange-rates` | Add/update rate |
| GET | `/settings/reminders` | Reminder list |
| POST | `/settings/reminders/generate` | Generate reminders |
| GET | `/settings/audit-logs` | Audit log (paginated) |
| GET/PUT | `/settings/:key` | Single setting |

## 💰 Financial Calculations

All monetary values use **`Decimal.js`** (arbitrary precision) and PostgreSQL **`NUMERIC(18,2)`** — no floating-point errors.

### Interest Types
| Type | Formula |
|------|---------|
| **None** | `Interest = 0` |
| **Flat** | `Interest = Principal × Rate × (Days/365)` |
| **Reducing** | Sum of `Outstanding × Rate × (IntervalDays/365)` per installment |

### Payment Allocation
Payments are applied to installments **in chronological order** (oldest first):
- Each installment receives payment up to its `remaining_amount`
- Status updates: `pending` → `partially_paid` → `paid`
- Loan status auto-updates: `active` ↔ `overdue` ↔ `paid`

### Overpayment Policy
Controlled by setting `overpayment_allowed` (default `false`). When disabled, payments exceeding the outstanding balance are rejected.

## 🌐 Internationalization

- **Default**: Khmer (ខ្មែរ) — `km`
- **Secondary**: English — `en`
- Language persisted in `localStorage` (`lt_lang`)
- All UI strings in `frontend/js/i18n.js`
- Fonts: **Noto Sans Khmer** (Khmer) + **Inter** (Latin)

## 🎨 Theming

- **Light** (default) and **Dark** mode
- CSS custom properties in `:root` / `[data-theme="dark"]`
- Persisted in `localStorage` (`lt_theme`)
- Auto-detects `prefers-color-scheme` on first visit

## 🔐 Security Features

- **bcryptjs** (cost 10) for password hashing
- **JWT** (HS256) with short-lived access + refresh tokens
- **Parameterized queries** everywhere — no SQL injection
- **Helmet** for secure HTTP headers
- **CORS** restricted to configured origin
- **Rate limiting** (100 req / 15 min default)
- **Role-based access**: `admin` vs `staff`
- **Audit logging** on all mutating operations

## 🗃️ Database Schema

### Core Tables
| Table | Purpose |
|-------|---------|
| `users` | Authentication & roles |
| `borrowers` | Customer records |
| `currencies` | USD, KHR (extensible) |
| `exchange_rates` | Historical rates |
| `loans` | Loan agreements |
| `payments` | Payment records |
| `payment_schedules` | Auto-generated installment plan |
| `reminders` | Upcoming/overdue notifications |
| `audit_logs` | Immutable change trail |
| `settings` | Key-value configuration |

### Key Constraints
- **FK** on all relationships (`ON DELETE RESTRICT` by default)
- **Unique** on `users.username`, `users.email`, `borrowers.phone_number`, `borrowers.national_id`, `loans.loan_id`, `payments.payment_id`
- **Indexes** on foreign keys, dates, statuses for query performance
- **Triggers** auto-update `updated_at` timestamps

## 🧪 Testing

### Manual Test Checklist
1. **Auth**: login, logout, token refresh, password change
2. **Borrowers**: CRUD, duplicate phone/ID prevention
3. **Loans**: create with each interest type/frequency, edit lock after payment, schedule generation
4. **Payments**: record, edit (re-allocates), reverse, overpayment rejection
5. **Dashboard**: stats match DB, charts render, deadlines appear
6. **Reports**: all 6 reports load, CSV exports valid
7. **Settings**: exchange rate, reminders, overpayment toggle, audit logs (admin)
8. **I18n**: switch Khmer ↔ English, all labels update
9. **Theme**: toggle light/dark, persists across reloads
10. **Responsive**: works at 375px, 768px, 1440px

### API Testing
```bash
# Health check
curl http://localhost:3000/api/health

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Use token
TOKEN=<access_token>
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/auth/me
```

## 🚢 Production Deployment (Ubuntu 22.04 / AWS EC2)

### 1. Server Setup
```bash
sudo apt update && sudo apt install -y postgresql postgresql-contrib nginx nodejs npm
sudo systemctl enable --now postgresql nginx
```

### 2. Database
```bash
sudo -u postgres psql -c "CREATE DATABASE loan_tracker;"
sudo -u postgres psql -c "CREATE USER loan_user WITH ENCRYPTED PASSWORD 'strong_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE loan_tracker TO loan_user;"
```

### 3. Application
```bash
# Clone/copy project to /opt/loan-tracker
cd /opt/loan-tracker/backend
cp .env.example .env
# Edit .env with production values (JWT_SECRET ≥32 chars, DB creds)
npm ci --omit=dev
npm run migrate
# npm run seed  # skip in production
```

### 4. PM2 Process Manager
```bash
sudo npm install -g pm2
pm2 start server.js --name loan-tracker
pm2 save
pm2 startup systemd -u $USER --hp $HOME
# Follow the printed command to enable on boot
```

### 5. Nginx Reverse Proxy
```nginx
# /etc/nginx/sites-available/loan-tracker
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/loan-tracker /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 6. SSL (Let's Encrypt)
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### 7. Firewall
```bash
sudo ufw allow 'Nginx Full'
sudo ufw allow OpenSSH
sudo ufw enable
```

## 📁 Project Structure Details

```
loan-tracker/
├── frontend/                    # Served statically by Express
│   ├── *.html                   # 8 pages
│   ├── css/
│   │   ├── style.css           # 1,200+ lines, all components
│   │   └── responsive.css      # Breakpoints: 1200, 900, 640, 400
│   └── js/
│       ├── i18n.js             # 500+ translation keys
│       ├── api.js              # Fetch wrapper + auth
│       ├── ui.js               # Modals, toasts, CSV, pagination
│       ├── dashboard.js        # Chart.js integration
│       ├── borrowers.js        # Table + modal CRUD
│       ├── loans.js            # Table + modal CRUD + currency/borrower loads
│       ├── loanDetails.js      # Detail view + schedule + payment modal
│       ├── payments.js         # Table + reverse + CSV export
│       ├── reports.js          # 6 report types + CSV/print
│       └── settings.js         # Settings forms + audit log
├── backend/
│   ├── server.js               # Express + middleware + static serving
│   ├── config/database.js      # pg Pool (max 20, timeouts)
│   ├── controllers/            # 6 controllers, ~2,500 lines total
│   ├── routes/                 # 6 route files, RESTful
│   ├── middleware/
│   │   ├── auth.js             # JWT + roles
│   │   ├── validation.js       # 9 validation chains
│   │   └── errorHandler.js     # Centralized errors
│   ├── services/
│   │   ├── loanCalculator.js   # Decimal.js financial math
│   │   └── idGenerator.js      # LN-/PAY- prefixed IDs
│   ├── utils/
│   │   ├── logger.js           # Winston (file + console)
│   │   └── audit.js            # Async audit trail
│   ├── migrations/
│   │   ├── 001_create_tables.sql  # 300+ lines, full schema
│   │   ├── run.js              # Tracks executed migrations
│   │   └── seed.js             # 5 borrowers, 5 loans, payments
│   └── package.json            # 11 dependencies
└── README.md
```

## 🛠️ Development Commands

```bash
cd backend
npm run dev        # Nodemon auto-reload
npm run migrate    # Run pending migrations
npm run seed       # Seed dev data (idempotent)
npm start          # Production start
```

## 🔧 Configuration Reference

| Setting | Key | Default | Description |
|---------|-----|---------|-------------|
| Overpayment allowed | `overpayment_allowed` | `false` | Allow payments > outstanding |
| Default currency | `default_currency` | `"USD"` | New loan default |
| Interest method | `interest_calculation_method` | `"reducing"` | Default interest type |
| Reminder days | `reminder_days_before` | `3` | Days before due to remind |
| Company name | `company_name` | `"Loan Tracker"` | Receipt header |
| Company address | `company_address` | `""` | Receipt footer |
| Company phone | `company_phone` | `""` | Receipt footer |
| Receipt footer | `receipt_footer` | `"Thank you..."` | Receipt bottom text |

All settings editable via **Settings** page (admin) or API.

## 📋 License

MIT License — feel free to use, modify, and distribute.

---

**Built with**: Node.js, Express, PostgreSQL, Chart.js, Vanilla ES6+, CSS Custom Properties, Decimal.js
