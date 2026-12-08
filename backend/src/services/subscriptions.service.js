const db = require('../config/db');

const getSubscriptions = async ({ page = 1, limit = 20, statusId, userId }) => {
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];
  let idx = 1;

  if (statusId) {
    conditions.push(`s.status_id = $${idx++}`);
    params.push(statusId);
  }
  if (userId) {
    conditions.push(`s.user_id = $${idx++}`);
    params.push(userId);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await db.query(`SELECT COUNT(*) FROM subscriptions s ${where}`, params);
  const total = parseInt(countResult.rows[0].count);

  const result = await db.query(
    `SELECT 
       s.*,
       u.email, u.first_name, u.last_name,
       tp.plan_name, tp.price,
       ss.status_name, ss.status_code
     FROM subscriptions s
     JOIN users u ON u.user_id = s.user_id
     JOIN tariff_plans tp ON tp.plan_id = s.plan_id
     JOIN subscription_statuses ss ON ss.status_id = s.status_id
     ${where}
     ORDER BY s.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, offset]
  );

  return {
    data: result.rows,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getSubscriptionById = async (id) => {
  const result = await db.query(
    `SELECT 
       s.*,
       u.email, u.first_name, u.last_name,
       tp.plan_name, tp.price, tp.duration_days,
       ss.status_name, ss.status_code
     FROM subscriptions s
     JOIN users u ON u.user_id = s.user_id
     JOIN tariff_plans tp ON tp.plan_id = s.plan_id
     JOIN subscription_statuses ss ON ss.status_id = s.status_id
     WHERE s.subscription_id = $1`,
    [id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Подписка не найдена');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const createSubscription = async (data) => {
  const { userId, planId, statusId, startDate, endDate, autoRenew } = data;

  const result = await db.query(
    `INSERT INTO subscriptions (user_id, plan_id, status_id, start_date, end_date, auto_renew)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [userId, planId, statusId, startDate, endDate, autoRenew ?? true]
  );

  return result.rows[0];
};

const cancelSubscription = async (id) => {
  const statusResult = await db.query(
    `SELECT status_id FROM subscription_statuses WHERE status_code = 'cancelled'`
  );

  if (statusResult.rows.length === 0) {
    const error = new Error('Статус cancelled не найден');
    error.status = 500;
    throw error;
  }

  const result = await db.query(
    `UPDATE subscriptions 
     SET status_id = $1, auto_renew = false
     WHERE subscription_id = $2
     RETURNING *`,
    [statusResult.rows[0].status_id, id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Подписка не найдена');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const getUserSubscriptions = async (userId) => {
  const result = await db.query(
    `SELECT 
       s.*,
       tp.plan_name, tp.price,
       ss.status_name, ss.status_code
     FROM subscriptions s
     JOIN tariff_plans tp ON tp.plan_id = s.plan_id
     JOIN subscription_statuses ss ON ss.status_id = s.status_id
     WHERE s.user_id = $1
     ORDER BY s.created_at DESC`,
    [userId]
  );

  return result.rows;
};

module.exports = {
  getSubscriptions,
  getSubscriptionById,
  createSubscription,
  cancelSubscription,
  getUserSubscriptions,
};