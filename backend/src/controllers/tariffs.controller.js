const db = require('../config/db');

const getTariffs = async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];
    if (req.query.active === 'true' || req.query.active === 'false') {
      params.push(req.query.active === 'true');
      conditions.push(`is_active = $${params.length}`);
    }
    if (req.query.period) {
      params.push(req.query.period);
      conditions.push(`period_type = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT * FROM tariff_plans ${where} ORDER BY plan_id`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const createTariff = async (req, res, next) => {
  try {
    const { planName, price, durationDays, description, isActive, periodType } = req.body;
    if (!planName || price === undefined || !durationDays) {
      return res.status(400).json({
        success: false,
        message: 'Укажите название, цену и длительность',
      });
    }

    const period = periodType || (Number(durationDays) >= 360 ? 'year' : Number(durationDays) <= 7 ? 'trial' : 'month');
    const result = await db.query(
      `INSERT INTO tariff_plans (plan_name, period_type, price, duration_days, description, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [planName, period, price, durationDays, description || null, isActive ?? true]
    );

    res.status(201).json({ success: true, message: 'Тариф создан', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const updateTariff = async (req, res, next) => {
  try {
    const { planName, price, durationDays, description, isActive, periodType } = req.body;
    const result = await db.query(
      `UPDATE tariff_plans SET
         plan_name = COALESCE($1, plan_name),
         period_type = COALESCE($2, period_type),
         price = COALESCE($3, price),
         duration_days = COALESCE($4, duration_days),
         description = COALESCE($5, description),
         is_active = COALESCE($6, is_active)
       WHERE plan_id = $7
       RETURNING *`,
      [planName, periodType, price, durationDays, description, isActive, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Тариф не найден' });
    }

    res.json({ success: true, message: 'Тариф обновлён', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteTariff = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM tariff_plans WHERE plan_id = $1 RETURNING plan_id`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Тариф не найден' });
    }
    res.json({ success: true, message: 'Тариф удалён' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTariffs,
  createTariff,
  updateTariff,
  deleteTariff,
};
