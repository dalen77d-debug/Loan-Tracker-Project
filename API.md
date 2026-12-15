# Loan Tracker — API Reference

**Base URL**: `http://localhost:3000/api`  
**Auth**: Bearer token (JWT) in `Authorization` header  
**Content-Type**: `application/json`

---

## Authentication

All endpoints except `/auth/login`, `/auth/register`, `/auth/refresh-token`, `/auth/forgot-password` require a valid JWT.

### POST `/auth/register`
Register a new user (admin only in production).

**Request**:
```json
{
  "username": "string (3-50, alphanumeric + underscore)",
  "email": "string (valid email)",
  "password": "string (min 6, upper + lower + digit)",
  "full_name": "string (2-100)",
  "role": "staff"  // optional: "admin" | "staff"
}
```

**Response 201**:
```json
{
  "success": true,
  "data": {
    "user": { "id": "uuid", "username": "string", "email": "string", "full_name": "string", "role": "string" },
    "token": "jwt",
    "refreshToken": "jwt"
  }
}
```

### POST `/auth/login`
**Request**:
```json
{ "username": "string", "password": "string" }
```

**Response 200**:
```json
{
  "success": true,
  "data": { "user": {...}, "token": "jwt", "refreshToken": "jwt" }
}
```

### POST `/auth/refresh-token`
**Request**:
```json
{ "refreshToken": "jwt" }
```

**Response 200**:
```json
{ "success": true, "data": { "token": "jwt", "refreshToken": "jwt" } }
```

### GET `/auth/me`
Returns current user profile.

### PUT `/auth/profile`
**Request**: `{ "full_name": "string", "email": "string" }`

### POST `/auth/change-password`
**Request**:
```json
{ "current_password": "string", "new_password": "string" }
```

---

## Borrowers

### GET `/borrowers`
Owners/admins see all borrowers. Credit Officers (`co`/`staff`) see only borrowers assigned to their account; accessing another CO's borrower by ID returns `403 Forbidden`.
Query params:
- `page` (default 1)
- `limit` (default 20, max 100)
- `search` (name/phone/email)
- `sortBy` (`full_name`, `phone_number`, `created_at`)
- `sortOrder` (`asc` | `desc`)

**Response**:
```json
{
  "success": true,
  "data": [
    { "id": "uuid", "full_name": "string", "phone_number": "string", "email": "string|null", "address": "string|null", "national_id": "string|null", "notes": "string|null", "created_at": "ISO", "updated_at": "ISO", "created_by_name": "string" }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 50, "totalPages": 3 }
}
```

### GET `/borrowers/:id`
Returns borrower + loans array + statistics.

### POST `/borrowers`
**Request**:
```json
{
  "full_name": "string (2-200)",
  "phone_number": "string (7-20)",
  "email": "string|null",
  "address": "string|null",
  "national_id": "string|null",
  "notes": "string|null",
  "co_id": "uuid (owner/admin only; optional)"
}
```
CO/staff assignments are set from the authenticated user. Owners/admins may assign a borrower to an active CO; if omitted, the borrower remains in the owner's portfolio.

### PUT `/borrowers/:id`
Borrower fields as POST (all optional); Owner/admin may change `co_id`, which reassigns the borrower's loans to the same CO.

### DELETE `/borrowers/:id`
Owner/admin only. Fails if borrower has active/overdue loans.

---

## Loans

### GET `/loans`
Owners/admins see all loans. Credit Officers (`co`/`staff`) see only loans assigned to their account; accessing another CO's loan by ID returns `403 Forbidden`.
Query params: `page`, `limit`, `search`, `status` (`active|paid|overdue|pending|archived`), `borrower_id`, `currency_id`, `start_date`, `end_date`, `sortBy`, `sortOrder`.

### GET `/loans/borrower/:borrowerId`
All loans for a borrower.

### GET `/loans/:id`
Returns loan + payment_schedule + payment_history + computed totals.

### POST `/loans`
**Request**:
```json
{
  "borrower_id": "uuid",
  "principal_amount": "decimal(18,2) > 0",
  "currency_id": "uuid",
  "interest_rate": "decimal(5,2) 0-100",
  "interest_type": "none|flat|reducing",
  "loan_start_date": "YYYY-MM-DD",
  "due_date": "YYYY-MM-DD",
  "loan_duration": "integer days",
  "payment_frequency": "daily|weekly|monthly|one-time",
  "notes": "string|null",
  "co_id": "uuid (owner/admin only; optional)"
}
```
Generates `loan_id` (LN-YYYYMMDD-XXXX) and payment_schedule automatically.
CO/staff loans are assigned to the authenticated user and can only be created for one of their assigned borrowers. Owners/admins may assign a loan to an active CO; that CO must also be assigned to the borrower. If omitted, the loan inherits the borrower's CO assignment or remains in the owner's portfolio.

Payment lists and all reports/dashboard totals are scoped to the loan's assigned CO for CO/staff users. Owners/admins see company-wide data.

### PUT `/loans/:id`
Fields optional. **Locked fields** if payments exist: `principal_amount`, `interest_rate`, `interest_type`, `payment_frequency`, `loan_start_date`, `due_date`, `loan_duration`. Regenerates schedule if unlocked fields change.

### DELETE `/loans/:id`
Admin only. Archives if payments exist; otherwise hard deletes.

---

## Payments

### GET `/payments`
Query params: `page`, `limit`, `search`, `loan_id`, `borrower_id`, `start_date`, `end_date`, `payment_method`.

### GET `/payments/:id`
Single payment with loan + borrower context.

### POST `/payments`
**Request**:
```json
{
  "loan_id": "uuid",
  "amount": "decimal(18,2) > 0",
  "currency_id": "uuid",
  "payment_date": "YYYY-MM-DD",
  "payment_method": "cash|bank_transfer|aba|acleda|other",
  "reference_number": "string|null",
  "notes": "string|null"
}
```
Allocates to `payment_schedules` chronologically. Updates loan status. Rejects overpayment if `overpayment_allowed` is false.

### PUT `/payments/:id`
Reverses old allocation, applies new amount, updates loan status.

### POST `/payments/:id/reverse`
Admin only. Marks `is_reversed=true`, un-allocates from schedule, updates loan status.

### DELETE `/payments/:id`
Admin only. Hard delete (reverses allocation if not already reversed).

---

## Reports

All support `start_date`, `end_date`, `currency_id`.

### GET `/reports/dashboard?period=today|week|month|year|custom`
Returns:
- `totals`: { total_loans, active_loans, paid_loans, overdue_loans }
- `by_currency`: array of { currency_code, currency_symbol, total_loans, active_loans, paid_loans, overdue_loans, total_lent, total_received, total_received_all, outstanding_balance, interest_expected }
- `monthly_loans`: [{ month, currency_id, loan_count, total_amount }]
- `monthly_payments`: [{ month, currency_id, payment_count, total_amount }]
- `recent_transactions`: [...]
- `upcoming_deadlines`: [...]
- `overdue_payments`: [...]

### GET `/reports/loans`
### GET `/reports/payments`
### GET `/reports/outstanding` (active + overdue loans with computed balances)
### GET `/reports/interest-income` (interest earned proportional to payments)
### GET `/reports/overdue` (overdue loans with days overdue)
### GET `/reports/borrowers` (borrower summary with loan counts)

---

## Settings

### GET `/settings`
All settings as key-value object.

### GET `/settings/currencies`
### GET `/settings/currencies/exchange-rates`

### POST `/settings/currencies/exchange-rates` (admin)
```json
{ "from_currency_id": "uuid", "to_currency_id": "uuid", "rate": "decimal", "effective_date": "YYYY-MM-DD" }
```

### GET `/settings/reminders`
Query: `sent` (bool), `type` (`upcoming|overdue`)

### POST `/settings/reminders/generate` (admin)
Creates reminders for upcoming (next N days) and overdue installments.

### GET `/settings/audit-logs` (admin)
Pagination: `page`, `limit`. Filters: `entity_type`, `user_id`.

### GET `/settings/:key`
### PUT `/settings/:key` (admin)
```json
{ "value": "any JSON" }
```

---

## Error Responses

All errors follow this format:
```json
{
  "success": false,
  "message": "Human-readable error",
  "code": "ERROR_CODE",
  "errors": [  // validation errors only
    { "field": "fieldName", "message": "Detail", "value": "badInput" }
  ]
}
```

Common codes:
- `NO_TOKEN`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `REFRESH_TOKEN_EXPIRED`
- `USER_NOT_FOUND`, `INVALID_CREDENTIALS`, `ACCOUNT_DEACTIVATED`
- `VALIDATION_ERROR`, `DUPLICATE_VALUE`, `USER_EXISTS`, `EMAIL_EXISTS`
- `BORROWER_NOT_FOUND`, `LOAN_NOT_FOUND`, `PAYMENT_NOT_FOUND`
- `HAS_ACTIVE_LOANS`, `LOAN_HAS_PAYMENTS`, `LOAN_ARCHIVED`, `LOAN_PAID`
- `OVERPAYMENT_NOT_ALLOWED`, `ALREADY_REVERSED`
- `FORBIDDEN`, `INTERNAL_ERROR`

HTTP status: 400 (validation), 401 (auth), 403 (role), 404 (not found), 500 (server).

---

## Pagination

All list endpoints return:
```json
"pagination": { "page": 1, "limit": 20, "total": 150, "totalPages": 8 }
```

---

## Rate Limiting

Default: **100 requests per 15 minutes** per IP. Configure via `RATE_LIMIT_WINDOW_MS` and `RATE_LIMIT_MAX_REQUESTS`.

---

## Example: Full Loan Cycle

```bash
# 1. Login
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r .data.token)

# 2. Create borrower
BID=$(curl -s -X POST localhost:3000/api/borrowers \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"full_name":"John Doe","phone_number":"012 345 678"}' | jq -r .data.id)

# 3. Get USD currency ID
CID=$(curl -s -H "Authorization: Bearer $TOKEN" localhost:3000/api/settings/currencies | jq -r '.data[] | select(.code=="USD") | .id')

# 4. Create loan (12% reducing, monthly, 1 year)
LID=$(curl -s -X POST localhost:3000/api/loans \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"borrower_id\":\"$BID\",\"principal_amount\":\"10000\",\"currency_id\":\"$CID\",\"interest_rate\":12,\"interest_type\":\"reducing\",\"loan_start_date\":\"2024-01-01\",\"due_date\":\"2025-01-01\",\"loan_duration\":365,\"payment_frequency\":\"monthly\"}" | jq -r .data.loan_id)

# 5. Record first payment
curl -s -X POST localhost:3000/api/payments \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"loan_id\":\"$LID\",\"amount\":\"1000\",\"currency_id\":\"$CID\",\"payment_date\":\"2024-02-01\",\"payment_method\":\"bank_transfer\"}"

# 6. Check dashboard
curl -s -H "Authorization: Bearer $TOKEN" localhost:3000/api/reports/dashboard
```

---

## Webhooks / Integrations (Future)

The `reminders` table and `/settings/reminders/generate` endpoint prepare the architecture for:
- **Telegram Bot**: poll `reminders WHERE is_sent=false` → send → mark `sent_at`
- **SMS Gateway**: same pattern with `sent_via='sms'`
- **Email**: `sent_via='email'`

No external providers are configured by default — the system only creates in-app reminders.