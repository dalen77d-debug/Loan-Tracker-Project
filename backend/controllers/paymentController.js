const { v4: uuidv4 } = require('uuid');
const { query, getClient } = require('../config/database');
const { logAudit } = require('../utils/audit');
const loanCalculator = require('../services/loanCalculator');
const IdGenerator = require('../services/idGenerator');
const Decimal = require('decimal.js');
const moment = require('moment');

const isOwner = (user) => ['owner', 'admin'].includes((user || {}).role);

/**
 * GET /api/payments - Get all payments with filters
 */
exports.getAllPayments = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    const loanId = req.query.loan_id || '';
    const borrowerId = req.query.borrower_id || '';
    const startDate = req.query.start_date || '';
    const endDate = req.query.end_date || '';
    const paymentMethod = req.query.payment_method || '';

    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (!isOwner(req.user)) {
      whereClause += ` AND COALESCE(l.co_id, l.created_by) = $${paramIndex}`;
      params.push(req.user.id);
      paramIndex++;
    }

    if (search) {
      whereClause += ` AND (p.payment_id ILIKE $${paramIndex} OR b.full_name ILIKE $${paramIndex} OR p.reference_number ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    if (loanId) {
      whereClause += ` AND p.loan_id = $${paramIndex}`;
      params.push(loanId);
      paramIndex++;
    }

    if (borrowerId) {
      whereClause += ` AND l.borrower_id = $${paramIndex}`;
      params.push(borrowerId);
      paramIndex++;
    }

    if (startDate) {
      whereClause += ` AND p.payment_date >= $${paramIndex}`;
      params.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereClause += ` AND p.payment_date <= $${paramIndex}`;
      params.push(endDate);
      paramIndex++;
    }

    if (paymentMethod) {
      whereClause += ` AND p.payment_method = $${paramIndex}`;
      params.push(paymentMethod);
      paramIndex++;
    }

    const countQuery = `
      SELECT COUNT(*) FROM payments p
      JOIN loans l ON p.loan_id = l.id
      JOIN borrowers b ON l.borrower_id = b.id
      ${whereClause}
    `;
    const countResult = await query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    const dataQuery = `
      SELECT
        p.*,
        l.loan_id as loan_number,
        b.full_name as borrower_name,
        b.phone_number as borrower_phone,
        c.code as currency_code,
        c.symbol as currency_symbol,
        u.full_name as recorded_by_name
      FROM payments p
      JOIN loans l ON p.loan_id = l.id
      JOIN borrowers b ON l.borrower_id = b.id
      JOIN currencies c ON p.currency_id = c.id
      LEFT JOIN users u ON p.created_by = u.id
      ${whereClause}
      ORDER BY p.payment_date DESC, p.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    params.push(limit, offset);

    const result = await query(dataQuery, params);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/payments/:id - Get single payment
 */
exports.getPaymentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const params = [id];
    const coFilter = isOwner(req.user) ? '' : ' AND COALESCE(l.co_id, l.created_by) = $2';
    if (!isOwner(req.user)) params.push(req.user.id);
    const result = await query(
      `SELECT
        p.*,
        l.loan_id as loan_number,
        l.principal_amount,
        l.interest_rate,
        l.interest_type,
        b.full_name as borrower_name,
        b.phone_number as borrower_phone,
        b.address as borrower_address,
        c.code as currency_code,
        c.symbol as currency_symbol,
        u.full_name as recorded_by_name
       FROM payments p
       JOIN loans l ON p.loan_id = l.id
       JOIN borrowers b ON l.borrower_id = b.id
       JOIN currencies c ON p.currency_id = c.id
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.id = $1${coFilter}`,
      params
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found',
        code: 'PAYMENT_NOT_FOUND'
      });
    }

    // Get loan totals
    const loanId = result.rows[0].loan_id;
    const totalsResult = await query(
      `SELECT COALESCE(SUM(amount), 0) as total_paid FROM payments WHERE loan_id = $1 AND is_reversed = false`,
      [loanId]
    );

    const payment = result.rows[0];
    payment.total_paid_on_loan = totalsResult.rows[0].total_paid;

    res.json({
      success: true,
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/payments - Record new payment
 */
exports.createPayment = async (req, res, next) => {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const {
      loan_id,
      amount,
      currency_id,
      payment_date,
      payment_method = 'cash',
      reference_number,
      notes
    } = req.body;

    // Get loan details
    const loanResult = await client.query(
      `SELECT l.*, c.code as currency_code
       FROM loans l
       JOIN currencies c ON l.currency_id = c.id
       WHERE l.id = $1`,
      [loan_id]
    );

    if (loanResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Loan not found',
        code: 'LOAN_NOT_FOUND'
      });
    }

    const loan = loanResult.rows[0];
    if (!isOwner(req.user) && (loan.co_id || loan.created_by) !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ success: false, message: 'Access denied to another CO loan', code: 'FORBIDDEN' });
    }

    // Check if loan is archived or fully paid
    if (loan.status === 'archived') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Cannot record payment for archived loan',
        code: 'LOAN_ARCHIVED'
      });
    }

    if (loan.status === 'paid') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Loan is already fully paid',
        code: 'LOAN_PAID'
      });
    }

    // Calculate total repayment and remaining balance
    const principal = new Decimal(loan.principal_amount);
    const interestAmount = loanCalculator.calculateInterest(
      principal,
      loan.interest_rate,
      loan.loan_duration,
      loan.interest_type,
      loan.payment_frequency
    );
    const totalRepayment = principal.plus(interestAmount);

    const paymentsResult = await client.query(
      'SELECT COALESCE(SUM(amount), 0) as total_paid FROM payments WHERE loan_id = $1 AND is_reversed = false',
      [loan_id]
    );
    const totalPaid = new Decimal(paymentsResult.rows[0].total_paid);
    const remainingBalance = totalRepayment.minus(totalPaid);
    const paymentAmount = new Decimal(amount);

    // Check overpayment policy
    const settingsResult = await client.query("SELECT value FROM settings WHERE key = 'overpayment_allowed'");
    const overpaymentAllowed = settingsResult.rows.length > 0 ? settingsResult.rows[0].value : false;

    if (!overpaymentAllowed && paymentAmount.gt(remainingBalance)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Payment amount exceeds remaining balance (${remainingBalance.toFixed(2)} ${loan.currency_code})`,
        code: 'OVERPAYMENT_NOT_ALLOWED',
        remaining_balance: remainingBalance.toFixed(2)
      });
    }

    // Generate payment ID
    let paymentId;
    let attempts = 0;
    do {
      paymentId = IdGenerator.generatePaymentId();
      const checkResult = await client.query('SELECT id FROM payments WHERE payment_id = $1', [paymentId]);
      if (checkResult.rows.length === 0) break;
      attempts++;
    } while (attempts < 10);

    const id = uuidv4();
    const result = await client.query(
      `INSERT INTO payments (id, payment_id, loan_id, amount, currency_id, payment_date, payment_method, reference_number, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [id, paymentId, loan_id, amount, currency_id, payment_date, payment_method, reference_number || null, notes || null, req.user.id]
    );

    const payment = result.rows[0];

    // Update payment schedules - allocate payment to installments
    await allocatePaymentToSchedule(client, loan_id, paymentAmount, payment_date);

    // Update loan status if fully paid
    const newTotalPaid = totalPaid.plus(paymentAmount);
    const newRemaining = totalRepayment.minus(newTotalPaid);

    let newStatus = loan.status;
    if (newRemaining.isZero() || newRemaining.lte(0)) {
      newStatus = 'paid';
    } else if (loan.status === 'overdue') {
      // Check if there are still overdue installments
      const overdueCheck = await client.query(
        `SELECT COUNT(*) as count FROM payment_schedules
         WHERE loan_id = $1 AND status = 'overdue' AND remaining_amount > 0`,
        [loan_id]
      );
      if (parseInt(overdueCheck.rows[0].count) === 0) {
        newStatus = 'active';
      }
    }

    if (newStatus !== loan.status) {
      await client.query('UPDATE loans SET status = $1, updated_at = NOW() WHERE id = $2', [newStatus, loan_id]);
    }

    await client.query('COMMIT');

    // Log audit
    await logAudit(req.user.id, 'CREATE', 'payment', id, null, payment, req.ip, req.headers['user-agent']);

    // Get borrower info for response
    const borrowerResult = await query(
      'SELECT full_name, phone_number FROM borrowers WHERE id = $1',
      [loan.borrower_id]
    );

    payment.borrower_name = borrowerResult.rows[0]?.full_name;
    payment.remaining_balance = newRemaining.toFixed(2);
    payment.total_paid = newTotalPaid.toFixed(2);
    payment.loan_status = newStatus;

    res.status(201).json({
      success: true,
      message: 'Payment recorded successfully',
      data: payment
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

/**
 * PUT /api/payments/:id - Update payment (creates audit trail)
 */
exports.updatePayment = async (req, res, next) => {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const { amount, payment_date, payment_method, reference_number, notes } = req.body;

    // Get current payment
    const currentResult = await client.query(
      `SELECT p.*, l.co_id AS loan_co_id, l.created_by AS loan_created_by
       FROM payments p
       JOIN loans l ON l.id = p.loan_id
       WHERE p.id = $1`,
      [id]
    );
    if (currentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Payment not found',
        code: 'PAYMENT_NOT_FOUND'
      });
    }
    const currentPayment = currentResult.rows[0];
    if (!isOwner(req.user) && (currentPayment.loan_co_id || currentPayment.loan_created_by) !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ success: false, message: 'Access denied to another CO payment', code: 'FORBIDDEN' });
    }

    if (currentPayment.is_reversed) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Cannot update a reversed payment',
        code: 'PAYMENT_REVERSED'
      });
    }

    const loanId = currentPayment.loan_id;

    // Reverse old schedule allocation
    await reversePaymentFromSchedule(client, loanId, currentPayment.amount, currentPayment.payment_date);

    // Update payment
    const result = await client.query(
      `UPDATE payments SET
        amount = COALESCE($1, amount),
        payment_date = COALESCE($2, payment_date),
        payment_method = COALESCE($3, payment_method),
        reference_number = $4,
        notes = $5,
        updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [amount, payment_date, payment_method, reference_number || null, notes || null, id]
    );

    const updatedPayment = result.rows[0];

    // Allocate new amount to schedule
    await allocatePaymentToSchedule(client, loanId, new Decimal(updatedPayment.amount), updatedPayment.payment_date);

    // Update loan status
    await updateLoanStatus(client, loanId);

    await client.query('COMMIT');

    // Log audit
    await logAudit(req.user.id, 'UPDATE', 'payment', id, currentPayment, updatedPayment, req.ip, req.headers['user-agent']);

    res.json({
      success: true,
      message: 'Payment updated successfully',
      data: updatedPayment
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

/**
 * POST /api/payments/:id/reverse - Reverse a payment
 */
exports.reversePayment = async (req, res, next) => {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const { id } = req.params;

    const paymentResult = await client.query('SELECT * FROM payments WHERE id = $1', [id]);
    if (paymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Payment not found',
        code: 'PAYMENT_NOT_FOUND'
      });
    }

    const payment = paymentResult.rows[0];

    if (payment.is_reversed) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Payment already reversed',
        code: 'ALREADY_REVERSED'
      });
    }

    // Mark as reversed
    await client.query(
      `UPDATE payments SET is_reversed = true, reversed_by = $1, reversed_at = NOW(), updated_at = NOW()
       WHERE id = $2`,
      [req.user.id, id]
    );

    // Reverse schedule allocation
    await reversePaymentFromSchedule(client, payment.loan_id, payment.amount, payment.payment_date);

    // Update loan status
    await updateLoanStatus(client, payment.loan_id);

    await client.query('COMMIT');

    // Log audit
    await logAudit(req.user.id, 'REVERSE', 'payment', id, payment, { is_reversed: true }, req.ip, req.headers['user-agent']);

    res.json({
      success: true,
      message: 'Payment reversed successfully'
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

/**
 * DELETE /api/payments/:id - Delete payment (admin only, hard delete)
 */
exports.deletePayment = async (req, res, next) => {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const { id } = req.params;

    const paymentResult = await client.query('SELECT * FROM payments WHERE id = $1', [id]);
    if (paymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Payment not found',
        code: 'PAYMENT_NOT_FOUND'
      });
    }

    const payment = paymentResult.rows[0];

    if (!payment.is_reversed) {
      await reversePaymentFromSchedule(client, payment.loan_id, payment.amount, payment.payment_date);
      await updateLoanStatus(client, payment.loan_id);
    }

    await client.query('DELETE FROM payments WHERE id = $1', [id]);

    await client.query('COMMIT');

    // Log audit
    await logAudit(req.user.id, 'DELETE', 'payment', id, payment, null, req.ip, req.headers['user-agent']);

    res.json({
      success: true,
      message: 'Payment deleted successfully'
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

/**
 * Helper: Allocate payment to schedule installments
 */
async function allocatePaymentToSchedule(client, loanId, paymentAmount, paymentDate) {
  let remainingPayment = new Decimal(paymentAmount);

  // Get schedules in order
  const scheduleResult = await client.query(
    `SELECT * FROM payment_schedules
     WHERE loan_id = $1 AND remaining_amount > 0
     ORDER BY payment_date ASC, installment_number ASC`,
    [loanId]
  );

  for (const installment of scheduleResult.rows) {
    if (remainingPayment.isZero()) break;

    const remaining = new Decimal(installment.remaining_amount);
    const allocation = Decimal.min(remainingPayment, remaining);
    const newPaid = new Decimal(installment.paid_amount).plus(allocation);
    const newRemaining = new Decimal(installment.total_amount).minus(newPaid);

    let status;
    if (newRemaining.isZero()) {
      status = 'paid';
    } else if (newPaid.gt(0)) {
      status = 'partially_paid';
    } else {
      status = installment.status;
    }

    await client.query(
      `UPDATE payment_schedules SET paid_amount = $1, remaining_amount = $2, status = $3, updated_at = NOW()
       WHERE id = $4`,
      [newPaid.toFixed(2), newRemaining.toFixed(2), status, installment.id]
    );

    remainingPayment = remainingPayment.minus(allocation);
  }

  // If overpayment (when allowed), it will be unallocated (stored in payments but not in schedule)
  // This is acceptable when overpayment_allowed is true
}

/**
 * Helper: Reverse payment allocation from schedule
 */
async function reversePaymentFromSchedule(client, loanId, amount, paymentDate) {
  let remainingToReverse = new Decimal(amount);

  // Get paid installments in reverse order (most recent first)
  const scheduleResult = await client.query(
    `SELECT * FROM payment_schedules
     WHERE loan_id = $1 AND paid_amount > 0
     ORDER BY installment_number DESC`,
    [loanId]
  );

  for (const installment of scheduleResult.rows) {
    if (remainingToReverse.isZero()) break;

    const paid = new Decimal(installment.paid_amount);
    const reversal = Decimal.min(remainingToReverse, paid);
    const newPaid = paid.minus(reversal);
    const newRemaining = new Decimal(installment.total_amount).minus(newPaid);

    let status;
    const today = moment();
    const instDate = moment(installment.payment_date);

    if (newRemaining.isZero()) {
      status = 'paid';
    } else if (newPaid.gt(0)) {
      status = 'partially_paid';
    } else if (instDate.isBefore(today, 'day')) {
      status = 'overdue';
    } else if (instDate.diff(today, 'days') <= 3) {
      status = 'due_soon';
    } else {
      status = 'pending';
    }

    await client.query(
      `UPDATE payment_schedules SET paid_amount = $1, remaining_amount = $2, status = $3, updated_at = NOW()
       WHERE id = $4`,
      [newPaid.toFixed(2), newRemaining.toFixed(2), status, installment.id]
    );

    remainingToReverse = remainingToReverse.minus(reversal);
  }
}

/**
 * Helper: Update loan status based on payments and schedule
 */
async function updateLoanStatus(client, loanId) {
  const loanResult = await client.query('SELECT * FROM loans WHERE id = $1', [loanId]);
  if (loanResult.rows.length === 0) return;

  const loan = loanResult.rows[0];
  if (loan.status === 'archived') return;

  const principal = new Decimal(loan.principal_amount);
  const interestAmount = loanCalculator.calculateInterest(
    principal,
    loan.interest_rate,
    loan.loan_duration,
    loan.interest_type,
    loan.payment_frequency
  );
  const totalRepayment = principal.plus(interestAmount);

  const paymentsResult = await client.query(
    'SELECT COALESCE(SUM(amount), 0) as total_paid FROM payments WHERE loan_id = $1 AND is_reversed = false',
    [loanId]
  );
  const totalPaid = new Decimal(paymentsResult.rows[0].total_paid);
  const remaining = totalRepayment.minus(totalPaid);

  let newStatus;
  if (remaining.lte(0)) {
    newStatus = 'paid';
  } else {
    // Check for overdue installments
    const overdueResult = await client.query(
      `SELECT COUNT(*) as count FROM payment_schedules
       WHERE loan_id = $1 AND status = 'overdue' AND remaining_amount > 0`,
      [loanId]
    );
    newStatus = parseInt(overdueResult.rows[0].count) > 0 ? 'overdue' : 'active';
  }

  if (newStatus !== loan.status) {
    await client.query('UPDATE loans SET status = $1, updated_at = NOW() WHERE id = $2', [newStatus, loanId]);
  }
}