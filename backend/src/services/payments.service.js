const db = require('../config/db');

const getPayments = async ({ page = 1, limit = 20, statusId, userId }) => {
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];
  let idx = 1;

  if (statusId) {
    conditions.push(`p.status_id = $${idx++}`);
    params.push(statusId);
  }
  if (userId) {
    conditions.push(`p.user_id = $${idx++}`);
    params.push(userId);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await db.query(`SELECT COUNT(*) FROM payments p ${where}`, params);
  const total = parseInt(countResult.rows[0].count);

  const result = await db.query(
    `SELECT 
       p.*,
       u.email, u.first_name, u.last_name,
       pm.method_name,
       ps.status_name, ps.status_code,
       pr.code AS promocode
     FROM payments p
     JOIN users u ON u.user_id = p.user_id
     JOIN payment_methods pm ON pm.method_id = p.method_id
     JOIN payment_statuses ps ON ps.status_id = p.status_id
     LEFT JOIN promocodes pr ON pr.promocode_id = p.promocode_id
     ${where}
     ORDER BY p.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, offset]
  );

  return {
    data: result.rows,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getPaymentById = async (id) => {
  const result = await db.query(
    `SELECT 
       p.*,
       u.email, u.first_name, u.last_name,
       pm.method_name,
       ps.status_name, ps.status_code,
       pr.code AS promocode
     FROM payments p
     JOIN users u ON u.user_id = p.user_id
     JOIN payment_methods pm ON pm.method_id = p.method_id
     JOIN payment_statuses ps ON ps.status_id = p.status_id
     LEFT JOIN promocodes pr ON pr.promocode_id = p.promocode_id
     WHERE p.payment_id = $1`,
    [id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Платёж не найден');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const createPayment = async (data) => {
  const { userId, subscriptionId, methodId, statusId, amount, promocodeId, transactionId } = data;

  const result = await db.query(
    `INSERT INTO payments (
       user_id, subscription_id, method_id, status_id, amount, promocode_id, transaction_id, paid_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
     RETURNING *`,
    [userId, subscriptionId || null, methodId, statusId, amount, promocodeId || null, transactionId || null]
  );

  return result.rows[0];
};

const updatePaymentStatus = async (id, statusId) => {
  const result = await db.query(
    `UPDATE payments SET status_id = $1 WHERE payment_id = $2 RETURNING *`,
    [statusId, id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Платёж не найден');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

module.exports = {
  getPayments,
  getPaymentById,
  createPayment,
  updatePaymentStatus,
};