const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { logAudit } = require('../utils/audit');

const isOwner = (user) => ['owner', 'admin'].includes((user || {}).role);

exports.listCOs = async (req, res, next) => {
  try {
    const params = [];
    let where = `WHERE u.role IN ('co', 'staff')`;
    if (!isOwner(req.user)) {
      params.push(req.user.id);
      where += ` AND u.id = $1`;
    }
    const sql = `
      SELECT
        u.id, u.username, u.email, u.full_name, u.role, u.is_active,
        u.phone_number, u.zone_area, u.capital_limit_usd, u.capital_limit_khr, u.created_at,
        COUNT(DISTINCT b.id)::int AS total_borrowers,
        COUNT(DISTINCT l.id) FILTER (WHERE l.status IN ('active','overdue'))::int AS active_loans,
        COUNT(DISTINCT l.id) FILTER (WHERE l.status = 'pending')::int AS pending_loans,
        COUNT(DISTINCT l.id) FILTER (WHERE l.status = 'overdue')::int AS overdue_loans,
        COALESCE(SUM(l.principal_amount) FILTER (WHERE l.status IN ('active','overdue') AND c.code = 'USD'), 0) AS active_principal_usd,
        COALESCE(SUM(l.principal_amount) FILTER (WHERE l.status IN ('active','overdue') AND c.code = 'KHR'), 0) AS active_principal_khr
      FROM users u
      LEFT JOIN borrowers b ON COALESCE(b.co_id, b.created_by) = u.id
      LEFT JOIN loans l ON COALESCE(l.co_id, l.created_by) = u.id
      LEFT JOIN currencies c ON c.id = l.currency_id
      ${where}
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `;
    const result = await query(sql, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.createCO = async (req, res, next) => {
  try {
    if (!isOwner(req.user)) return res.status(403).json({ success: false, message: 'Owner access required' });
    const { username, email, password, full_name, phone_number = '', zone_area = '', capital_limit_usd = 0, capital_limit_khr = 0 } = req.body;
    if (!username || !email || !password || !full_name) return res.status(400).json({ success: false, message: 'Missing required fields' });

    const exists = await query('SELECT id FROM users WHERE username = $1 OR email = $2', [username, email]);
    if (exists.rows.length > 0) return res.status(400).json({ success: false, message: 'Username or email already exists' });

    const hash = await bcrypt.hash(password, 10);
    const id = uuidv4();
    const result = await query(
      `INSERT INTO users (id, username, email, password_hash, full_name, role, phone_number, zone_area, capital_limit_usd, capital_limit_khr)
       VALUES ($1,$2,$3,$4,$5,'co',$6,$7,$8,$9)
       RETURNING id, username, email, full_name, role, phone_number, zone_area, capital_limit_usd, capital_limit_khr, is_active`,
      [id, username, email, hash, full_name, phone_number, zone_area, Number(capital_limit_usd) || 0, Number(capital_limit_khr) || 0]
    );
    await logAudit(req.user.id, 'CREATE_CO', 'user', id, null, result.rows[0], req.ip, req.headers['user-agent']);
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.updateCO = async (req, res, next) => {
  try {
    if (!isOwner(req.user)) return res.status(403).json({ success: false, message: 'Owner access required' });
    const { id } = req.params;
    const { full_name, phone_number, zone_area, capital_limit_usd, capital_limit_khr, is_active } = req.body;
    const result = await query(
      `UPDATE users SET
        full_name = COALESCE($1, full_name),
        phone_number = COALESCE($2, phone_number),
        zone_area = COALESCE($3, zone_area),
        capital_limit_usd = COALESCE($4, capital_limit_usd),
        capital_limit_khr = COALESCE($5, capital_limit_khr),
        is_active = COALESCE($6, is_active),
        updated_at = NOW()
       WHERE id = $7
       RETURNING id, username, email, full_name, role, phone_number, zone_area, capital_limit_usd, capital_limit_khr, is_active`,
      [full_name, phone_number, zone_area, capital_limit_usd, capital_limit_khr, is_active, id]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.getPendingLoans = async (req, res, next) => {
  try {
    const params = [];
    let coFilter = '';
    if (!isOwner(req.user)) {
      params.push(req.user.id);
      coFilter = `AND COALESCE(l.co_id, l.created_by) = $1`;
    }
    const result = await query(`
      SELECT l.*, b.full_name AS borrower_name, b.phone_number AS borrower_phone,
             c.code AS currency_code, c.symbol AS currency_symbol,
             u.full_name AS co_name
      FROM loans l
      JOIN borrowers b ON b.id = l.borrower_id
      JOIN currencies c ON c.id = l.currency_id
      LEFT JOIN users u ON u.id = COALESCE(l.co_id, l.created_by)
      WHERE l.status = 'pending' ${coFilter}
      ORDER BY l.created_at DESC
    `, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.decideLoan = async (req, res, next) => {
  try {
    if (!isOwner(req.user)) return res.status(403).json({ success: false, message: 'Only Owner can approve/reject loans' });
    const { id } = req.params;
    const { decision, reject_reason = '' } = req.body;
    const newStatus = decision === 'approve' ? 'active' : 'archived';
    const result = await query(
      `UPDATE loans
       SET status = $1, approved_by = $2, approved_at = NOW(), reject_reason = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [newStatus, req.user.id, decision === 'reject' ? reject_reason : null, id]
    );
    await logAudit(req.user.id, decision === 'approve' ? 'APPROVE_LOAN' : 'REJECT_LOAN', 'loan', id, null, result.rows[0], req.ip, req.headers['user-agent']);
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

// Capital Top-Up Requests (CO asks Owner for more funds)
exports.listCapitalRequests = async (req, res, next) => {
  try {
    const params = [];
    let where = '';
    if (!isOwner(req.user)) {
      params.push(req.user.id);
      where = 'WHERE cr.co_id = $1';
    }
    const result = await query(`
      SELECT cr.*, u.full_name AS co_name, u.zone_area, d.full_name AS decided_by_name
      FROM capital_requests cr
      JOIN users u ON u.id = cr.co_id
      LEFT JOIN users d ON d.id = cr.decided_by
      ${where}
      ORDER BY cr.created_at DESC
      LIMIT 100
    `, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.createCapitalRequest = async (req, res, next) => {
  try {
    const { amount_usd = 0, amount_khr = 0, purpose = '' } = req.body;
    if (Number(amount_usd) <= 0 && Number(amount_khr) <= 0) {
      return res.status(400).json({ success: false, message: 'សូមបញ្ចូលចំនួនទឹកប្រាក់ USD ឬ KHR ដែលត្រូវស្នើសុំ!' });
    }
    const result = await query(
      `INSERT INTO capital_requests (co_id, amount_usd, amount_khr, purpose)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.user.id, Number(amount_usd) || 0, Number(amount_khr) || 0, purpose]
    );
    await logAudit(req.user.id, 'REQUEST_CAPITAL', 'capital_request', result.rows[0].id, null, result.rows[0], req.ip, req.headers['user-agent']);
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.decideCapitalRequest = async (req, res, next) => {
  try {
    if (!isOwner(req.user)) return res.status(403).json({ success: false, message: 'Only Owner can approve capital requests' });
    const { id } = req.params;
    const { decision, reject_reason = '' } = req.body; // 'approved' | 'rejected'
    const reqRes = await query('SELECT * FROM capital_requests WHERE id = $1', [id]);
    if (reqRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Request not found' });
    const capReq = reqRes.rows[0];

    if (capReq.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request already processed' });
    }

    const updated = await query(
      `UPDATE capital_requests SET status = $1, reject_reason = $2, decided_by = $3, decided_at = NOW() WHERE id = $4 RETURNING *`,
      [decision, decision === 'rejected' ? reject_reason : null, req.user.id, id]
    );

    // If approved, add requested funds directly to the CO's capital limit
    if (decision === 'approved') {
      await query(
        `UPDATE users SET
          capital_limit_usd = COALESCE(capital_limit_usd, 0) + $1,
          capital_limit_khr = COALESCE(capital_limit_khr, 0) + $2,
          updated_at = NOW()
         WHERE id = $3`,
        [Number(capReq.amount_usd) || 0, Number(capReq.amount_khr) || 0, capReq.co_id]
      );
    }

    await logAudit(req.user.id, 'DECIDE_CAPITAL', 'capital_request', id, capReq, updated.rows[0], req.ip, req.headers['user-agent']);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) { next(err); }
};

exports.listHandovers = async (req, res, next) => {
  try {
    const params = [];
    let where = '';
    if (!isOwner(req.user)) {
      params.push(req.user.id);
      where = 'WHERE h.co_id = $1';
    }
    const result = await query(`
      SELECT h.*, u.full_name AS co_name, v.full_name AS verified_by_name
      FROM daily_handovers h
      JOIN users u ON u.id = h.co_id
      LEFT JOIN users v ON v.id = h.verified_by
      ${where}
      ORDER BY h.handover_date DESC, h.created_at DESC
      LIMIT 100
    `, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.createHandover = async (req, res, next) => {
  try {
    const { handover_date, amount_usd = 0, amount_khr = 0, notes = '' } = req.body;
    const coId = req.body.co_id && isOwner(req.user) ? req.body.co_id : req.user.id;
    const result = await query(
      `INSERT INTO daily_handovers (co_id, handover_date, amount_usd, amount_khr, notes)
       VALUES ($1, COALESCE($2, CURRENT_DATE), $3, $4, $5)
       RETURNING *`,
      [coId, handover_date || null, Number(amount_usd) || 0, Number(amount_khr) || 0, notes]
    );
    await logAudit(req.user.id, 'SUBMIT_HANDOVER', 'daily_handover', result.rows[0].id, null, result.rows[0], req.ip, req.headers['user-agent']);
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.verifyHandover = async (req, res, next) => {
  try {
    if (!isOwner(req.user)) return res.status(403).json({ success: false, message: 'Only Owner can verify cash handover' });
    const { status = 'verified' } = req.body;
    const result = await query(
      `UPDATE daily_handovers SET status = $1, verified_by = $2, verified_at = NOW() WHERE id = $3 RETURNING *`,
      [status, req.user.id, req.params.id]
    );
    await logAudit(req.user.id, 'VERIFY_HANDOVER', 'daily_handover', req.params.id, null, result.rows[0], req.ip, req.headers['user-agent']);
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};
