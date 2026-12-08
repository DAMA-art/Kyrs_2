const db = require('../config/db');

const REFUND_STATUS = ['requested', 'approved', 'rejected', 'paid'];
const DISPUTE_STATUS = ['open', 'resolved', 'rejected'];

const listRefunds = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         r.refund_id, r.payment_id, r.amount, r.reason, r.status, r.created_at,
         u.email, p.amount AS payment_amount
       FROM refunds r
       JOIN payments p ON p.payment_id = r.payment_id
       JOIN users u ON u.user_id = p.user_id
       ORDER BY r.refund_id DESC
       LIMIT 200`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const createRefund = async (req, res, next) => {
  try {
    const paymentId = parseInt(req.body.paymentId, 10);
    const amount = Number(req.body.amount);
    const reason = String(req.body.reason || '').slice(0, 500);
    const payment = await db.query(`SELECT amount FROM payments WHERE payment_id = $1`, [paymentId]);
    if (!payment.rows.length) {
      return res.status(404).json({ success: false, message: 'Платёж не найден' });
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > Number(payment.rows[0].amount)) {
      return res.status(400).json({ success: false, message: 'Сумма возврата должна быть больше нуля и не больше платежа' });
    }
    const result = await db.query(
      `INSERT INTO refunds (payment_id, amount, reason, status, processed_by)
       VALUES ($1, $2, $3, 'requested', $4)
       RETURNING refund_id`,
      [paymentId, amount, reason || null, req.user.id]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const updateRefund = async (req, res, next) => {
  try {
    const status = String(req.body.status || '');
    if (!REFUND_STATUS.includes(status)) {
      return res.status(400).json({ success: false, message: 'Неизвестный статус возврата' });
    }
    const result = await db.query(
      `UPDATE refunds
       SET status = $1, processed_by = $2
       WHERE refund_id = $3
       RETURNING refund_id, payment_id, status`,
      [status, req.user.id, req.params.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Возврат не найден' });
    }
    if (status === 'paid') {
      await db.query(
        `UPDATE payments
         SET status_id = (SELECT status_id FROM payment_statuses WHERE status_code = 'refunded')
         WHERE payment_id = $1`,
        [result.rows[0].payment_id]
      );
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const listDisputes = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         d.dispute_id, d.payment_id, d.user_id, d.reason, d.status, d.opened_at, d.resolved_at,
         u.email, p.amount
       FROM disputes d
       JOIN users u ON u.user_id = d.user_id
       JOIN payments p ON p.payment_id = d.payment_id
       ORDER BY d.dispute_id DESC
       LIMIT 200`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const createDispute = async (req, res, next) => {
  try {
    const paymentId = parseInt(req.body.paymentId, 10);
    const reason = String(req.body.reason || '').slice(0, 500);
    const payment = await db.query(`SELECT user_id FROM payments WHERE payment_id = $1`, [paymentId]);
    if (!payment.rows.length) {
      return res.status(404).json({ success: false, message: 'Платёж не найден' });
    }
    const result = await db.query(
      `INSERT INTO disputes (payment_id, user_id, reason, status)
       VALUES ($1, $2, $3, 'open')
       RETURNING dispute_id`,
      [paymentId, payment.rows[0].user_id, reason || null]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const updateDispute = async (req, res, next) => {
  try {
    const status = String(req.body.status || '');
    if (!DISPUTE_STATUS.includes(status)) {
      return res.status(400).json({ success: false, message: 'Неизвестный статус спора' });
    }
    const resolved = status === 'open' ? null : new Date();
    const resolver = status === 'open' ? null : req.user.id;
    const result = await db.query(
      `UPDATE disputes
       SET status = $1, resolved_at = $2, resolved_by = $3
       WHERE dispute_id = $4
       RETURNING dispute_id, status`,
      [status, resolved, resolver, req.params.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Спор не найден' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const listDebts = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         p.payment_id, p.amount, p.paid_at, u.email,
         ps.status_name, s.end_date, tp.plan_name
       FROM payments p
       JOIN users u ON u.user_id = p.user_id
       JOIN payment_statuses ps ON ps.status_id = p.status_id
       JOIN subscriptions s ON s.subscription_id = p.subscription_id
       JOIN tariff_plans tp ON tp.plan_id = s.plan_id
       WHERE ps.status_code IN ('pending', 'failed')
       ORDER BY p.payment_id DESC
       LIMIT 200`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listRefunds,
  createRefund,
  updateRefund,
  listDisputes,
  createDispute,
  updateDispute,
  listDebts,
};
