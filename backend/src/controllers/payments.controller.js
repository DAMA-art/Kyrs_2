const db = require('../config/db');

const getPayments = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { statusId, methodId, userId, search } = req.query;

    const conditions = [];
    const params = [];
    let idx = 1;

    if (statusId) {
      conditions.push(`p.status_id = $${idx++}`);
      params.push(statusId);
    }
    if (methodId) {
      conditions.push(`p.method_id = $${idx++}`);
      params.push(methodId);
    }
    if (userId) {
      conditions.push(`p.user_id = $${idx++}`);
      params.push(userId);
    }
    if (search) {
      conditions.push(`(u.email ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx += 1;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await db.query(
      `SELECT COUNT(*) FROM payments p JOIN users u ON u.user_id = p.user_id ${where}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    const result = await db.query(
      `SELECT 
         p.*,
         u.email, u.first_name, u.last_name,
         pm.method_name,
         ps.status_name, ps.status_code,
         (
           SELECT pr.code
           FROM promocode_usages pu
           JOIN promocodes pr ON pr.promocode_id = pu.promocode_id
           WHERE pu.payment_id = p.payment_id
           ORDER BY pu.used_at DESC
           LIMIT 1
         ) AS promocode
       FROM payments p
       JOIN users u ON u.user_id = p.user_id
       JOIN payment_methods pm ON pm.method_id = p.method_id
       JOIN payment_statuses ps ON ps.status_id = p.status_id
       ${where}
       ORDER BY p.payment_id
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    );

    res.json({
      success: true,
      data: result.rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

const getPaymentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT 
         p.*,
         u.email, u.first_name, u.last_name,
         pm.method_name,
         ps.status_name, ps.status_code,
         (
           SELECT pr.code
           FROM promocode_usages pu
           JOIN promocodes pr ON pr.promocode_id = pu.promocode_id
           WHERE pu.payment_id = p.payment_id
           ORDER BY pu.used_at DESC
           LIMIT 1
         ) AS promocode
       FROM payments p
       JOIN users u ON u.user_id = p.user_id
       JOIN payment_methods pm ON pm.method_id = p.method_id
       JOIN payment_statuses ps ON ps.status_id = p.status_id
       WHERE p.payment_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Платёж не найден' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const createPayment = async (req, res, next) => {
  try {
    const { userId, subscriptionId, methodId, statusId, amount, discountAmount } = req.body;

    const result = await db.query(
      `INSERT INTO payments (
         user_id, subscription_id, method_id, status_id, amount, discount_amount, paid_at
       ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
       RETURNING *`,
      [userId, subscriptionId, methodId, statusId, amount, discountAmount || 0]
    );

    res.status(201).json({
      success: true,
      message: 'Платёж создан',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const updatePaymentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { statusId } = req.body;

    const result = await db.query(
      `UPDATE payments SET status_id = $1 WHERE payment_id = $2 RETURNING *`,
      [statusId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Платёж не найден' });
    }

    res.json({ success: true, message: 'Статус платежа обновлён', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const getDictionaries = async (req, res, next) => {
  try {
    const [methods, statuses] = await Promise.all([
      db.query(`SELECT * FROM payment_methods ORDER BY method_id`),
      db.query(`SELECT * FROM payment_statuses ORDER BY status_id`),
    ]);

    res.json({
      success: true,
      data: {
        methods: methods.rows,
        statuses: statuses.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

const listMethods = async (req, res, next) => {
  try {
    const result = await db.query(`SELECT method_id, method_name FROM payment_methods ORDER BY method_id`);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPayments,
  getPaymentById,
  createPayment,
  updatePaymentStatus,
  getDictionaries,
  listMethods,
};