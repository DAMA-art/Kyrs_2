const db = require('../config/db');

const getSubscriptions = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { statusId, userId } = req.query;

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
    if (req.query.planId) {
      conditions.push(`s.plan_id = $${idx++}`);
      params.push(req.query.planId);
    }
    if (req.query.search) {
      conditions.push(`(u.email ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx})`);
      params.push(`%${req.query.search}%`);
      idx += 1;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await db.query(
      `SELECT COUNT(*)
       FROM subscriptions s
       JOIN users u ON u.user_id = s.user_id
       ${where}`,
      params
    );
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
       JOIN sub_statuses ss ON ss.status_id = s.status_id
       ${where}
       ORDER BY s.subscription_id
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

const getSubscriptionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT 
         s.*,
         u.email, u.first_name, u.last_name,
         tp.plan_name, tp.price, tp.duration_days,
         ss.status_name, ss.status_code
       FROM subscriptions s
       JOIN users u ON u.user_id = s.user_id
       JOIN tariff_plans tp ON tp.plan_id = s.plan_id
       JOIN sub_statuses ss ON ss.status_id = s.status_id
       WHERE s.subscription_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Подписка не найдена' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const createSubscription = async (req, res, next) => {
  try {
    const { userId, planId, statusId, startDate, endDate, autoRenew } = req.body;

    const result = await db.query(
      `INSERT INTO subscriptions (user_id, plan_id, status_id, start_date, end_date, auto_renew)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, planId, statusId, startDate, endDate, autoRenew ?? true]
    );

    res.status(201).json({
      success: true,
      message: 'Подписка создана',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const stamp = (date) => {
  const value = new Date(date);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDays = (date, days) => {
  const value = new Date(date);
  value.setDate(value.getDate() + Number(days));
  return stamp(value);
};

const discountOf = (rule, price) => {
  const value = Number(rule.discount_value);
  if (rule.discount_type === 'percent') return price * Math.min(value, 100) / 100;
  return value;
};

const reject = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const checkout = async (req, res, next) => {
  const planId = Number(req.body.planId);
  const methodId = Number(req.body.methodId);
  const code = String(req.body.promocode || '').trim();
  const promotionId = req.body.promotionId ? Number(req.body.promotionId) : null;
  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [String(req.user.id)]);

    const planResult = await client.query(
      `SELECT plan_id, plan_name, price, duration_days, period_type
       FROM tariff_plans
       WHERE plan_id = $1 AND is_active = TRUE`,
      [planId]
    );
    const plan = planResult.rows[0];
    if (!plan) throw reject(400, 'Выберите действующий тариф');

    const method = await client.query(`SELECT method_id FROM payment_methods WHERE method_id = $1`, [methodId]);
    if (!method.rows[0]) throw reject(400, 'Выберите способ оплаты');

    const price = Number(plan.price);
    let discount = 0;
    let promocodeId = null;

    if (code) {
      const promo = await client.query(
        `SELECT promocode_id, discount_type, discount_value
         FROM promocodes
         WHERE upper(code) = upper($1)
           AND is_active = TRUE
           AND (valid_from IS NULL OR valid_from <= CURRENT_DATE)
           AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
           AND (
             usage_limit IS NULL
             OR (SELECT COUNT(*) FROM promocode_usages pu WHERE pu.promocode_id = promocodes.promocode_id) < usage_limit
           )`,
        [code]
      );
      if (!promo.rows[0]) throw reject(400, 'Промокод недействителен или истёк');
      const used = await client.query(
        `SELECT 1 FROM promocode_usages WHERE promocode_id = $1 AND user_id = $2`,
        [promo.rows[0].promocode_id, req.user.id]
      );
      if (used.rows[0]) throw reject(400, 'Вы уже использовали этот промокод');
      promocodeId = promo.rows[0].promocode_id;
      discount = discountOf(promo.rows[0], price);
    } else if (promotionId) {
      const offer = await client.query(
        `SELECT promotion_id, discount_type, discount_value
         FROM promotions
         WHERE promotion_id = $1
           AND is_active = TRUE
           AND (start_date IS NULL OR start_date <= CURRENT_DATE)
           AND (end_date IS NULL OR end_date >= CURRENT_DATE)`,
        [promotionId]
      );
      if (!offer.rows[0]) throw reject(400, 'Предложение недоступно');
      discount = discountOf(offer.rows[0], price);
    }

    discount = Math.min(price, Math.max(0, Math.round(discount * 100) / 100));
    const amount = Math.round((price - discount) * 100) / 100;

    const statuses = await client.query(`SELECT status_id, status_code FROM sub_statuses`);
    const statusId = (codeName) => statuses.rows.find((row) => row.status_code === codeName)?.status_id;
    const activeStatus = statusId('active');
    const trialStatus = statusId('trial');
    const cancelledStatus = statusId('cancelled');
    if (!activeStatus || !cancelledStatus) throw reject(500, 'Не найдены статусы подписки');

    const current = await client.query(
      `SELECT s.subscription_id, s.plan_id, s.end_date
       FROM subscriptions s
       JOIN sub_statuses ss ON ss.status_id = s.status_id
       WHERE s.user_id = $1
         AND ss.status_code IN ('active', 'trial')
         AND s.end_date >= CURRENT_DATE
       ORDER BY s.end_date DESC
       LIMIT 1`,
      [req.user.id]
    );

    let subscriptionId;
    let endDate;
    const renewed = Boolean(current.rows[0] && Number(current.rows[0].plan_id) === planId);

    if (renewed) {
      subscriptionId = current.rows[0].subscription_id;
      endDate = addDays(current.rows[0].end_date, plan.duration_days);
      await client.query(
        `UPDATE subscriptions
         SET end_date = $1, auto_renew = TRUE, status_id = $2
         WHERE subscription_id = $3`,
        [endDate, plan.period_type === 'trial' ? (trialStatus || activeStatus) : activeStatus, subscriptionId]
      );
    } else {
      if (current.rows[0]) {
        await client.query(
          `UPDATE subscriptions SET status_id = $1, auto_renew = FALSE WHERE subscription_id = $2`,
          [cancelledStatus, current.rows[0].subscription_id]
        );
      }
      const startDate = stamp(new Date());
      endDate = addDays(new Date(), plan.duration_days);
      const created = await client.query(
        `INSERT INTO subscriptions (user_id, plan_id, status_id, start_date, end_date, auto_renew)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING subscription_id`,
        [
          req.user.id,
          planId,
          plan.period_type === 'trial' ? (trialStatus || activeStatus) : activeStatus,
          startDate,
          endDate,
        ]
      );
      subscriptionId = created.rows[0].subscription_id;
    }

    const paid = await client.query(`SELECT status_id FROM payment_statuses WHERE status_code = 'paid'`);
    if (!paid.rows[0]) throw reject(500, 'Не найден статус оплаты');
    const payment = await client.query(
      `INSERT INTO payments (user_id, subscription_id, method_id, status_id, amount, discount_amount, paid_at)
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
       RETURNING payment_id`,
      [req.user.id, subscriptionId, methodId, paid.rows[0].status_id, amount, discount]
    );

    if (promocodeId) {
      await client.query(
        `INSERT INTO promocode_usages (promocode_id, user_id, subscription_id, payment_id)
         VALUES ($1, $2, $3, $4)`,
        [promocodeId, req.user.id, subscriptionId, payment.rows[0].payment_id]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({
      success: true,
      message: renewed ? 'Подписка продлена' : 'Подписка оформлена',
      data: {
        subscriptionId,
        paymentId: payment.rows[0].payment_id,
        amount,
        discount,
        endDate,
        renewed,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

const cancelSubscription = async (req, res, next) => {
  try {
    const { id } = req.params;
    const owned = await db.query(
      `SELECT user_id FROM subscriptions WHERE subscription_id = $1`,
      [id]
    );
    if (owned.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Подписка не найдена' });
    }
    const staff = (req.user.roles || []).some((role) => role === 'admin' || role === 'billing');
    if (!staff && owned.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Можно отменить только свою подписку' });
    }

    const statusResult = await db.query(
      `SELECT status_id FROM sub_statuses WHERE status_code = 'cancelled'`
    );

    if (statusResult.rows.length === 0) {
      return res.status(500).json({ success: false, message: 'Статус cancelled не найден' });
    }

    const result = await db.query(
      `UPDATE subscriptions 
       SET status_id = $1, auto_renew = false
       WHERE subscription_id = $2
       RETURNING *`,
      [statusResult.rows[0].status_id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Подписка не найдена' });
    }

    res.json({ success: true, message: 'Подписка отменена', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const getUserSubscriptions = async (req, res, next) => {
  try {
    const { userId } = req.params;

    const result = await db.query(
      `SELECT 
         s.*,
         tp.plan_name, tp.price,
         ss.status_name, ss.status_code
       FROM subscriptions s
       JOIN tariff_plans tp ON tp.plan_id = s.plan_id
       JOIN sub_statuses ss ON ss.status_id = s.status_id
       WHERE s.user_id = $1
       ORDER BY s.start_date DESC, s.subscription_id DESC`,
      [userId]
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const getMySubscriptions = (req, res, next) => {
  req.params.userId = req.user.id;
  return getUserSubscriptions(req, res, next);
};

const getDictionaries = async (req, res, next) => {
  try {
    const [plans, statuses] = await Promise.all([
      db.query(`SELECT * FROM tariff_plans ORDER BY plan_id`),
      db.query(`SELECT * FROM sub_statuses ORDER BY status_id`),
    ]);

    res.json({
      success: true,
      data: {
        plans: plans.rows,
        statuses: statuses.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSubscriptions,
  getSubscriptionById,
  createSubscription,
  cancelSubscription,
  getUserSubscriptions,
  getMySubscriptions,
  getDictionaries,
  checkout,
};