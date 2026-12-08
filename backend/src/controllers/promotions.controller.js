const db = require('../config/db');

const dateOrNull = (value) => {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    const error = new Error('Дата в формате ГГГГ-ММ-ДД');
    error.status = 400;
    throw error;
  }
  return value;
};

const listPromotions = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         promotion_id, title, description, discount_type, discount_value,
         start_date, end_date, is_active
       FROM promotions
       ORDER BY promotion_id DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const listActive = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT promotion_id, title, description, discount_type, discount_value, start_date, end_date
       FROM promotions
       WHERE is_active = TRUE
         AND (start_date IS NULL OR start_date <= CURRENT_DATE)
         AND (end_date IS NULL OR end_date >= CURRENT_DATE)
       ORDER BY promotion_id`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const savePromotion = async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const discountType = req.body.discountType === 'fixed' ? 'fixed' : 'percent';
    const discountValue = Number(req.body.discountValue);
    const startDate = dateOrNull(req.body.startDate);
    const endDate = dateOrNull(req.body.endDate);
    if (!title) {
      return res.status(400).json({ success: false, message: 'Укажите название предложения' });
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === 'percent' && discountValue > 100)) {
      return res.status(400).json({ success: false, message: 'Укажите размер скидки' });
    }
    if (startDate && endDate && endDate < startDate) {
      return res.status(400).json({ success: false, message: 'Дата окончания не раньше даты начала' });
    }
    const fields = [
      title,
      String(req.body.description || '').slice(0, 1000) || null,
      discountType,
      discountValue,
      startDate,
      endDate,
      req.body.isActive !== false,
    ];
    const result = req.params.id
      ? await db.query(
        `UPDATE promotions
         SET title = $1, description = $2, discount_type = $3, discount_value = $4,
             start_date = $5, end_date = $6, is_active = $7
         WHERE promotion_id = $8
         RETURNING promotion_id`,
        [...fields, req.params.id]
      )
      : await db.query(
        `INSERT INTO promotions
           (title, description, discount_type, discount_value, start_date, end_date, is_active, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING promotion_id`,
        [...fields, req.user.id]
      );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Предложение не найдено' });
    }
    res.status(req.params.id ? 200 : 201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deletePromotion = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM promotions WHERE promotion_id = $1 RETURNING promotion_id`,
      [req.params.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Предложение не найдено' });
    }
    res.json({ success: true, message: 'Предложение удалено' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'К предложению привязан промокод. Сначала уберите связь у маркетолога',
      });
    }
    next(error);
  }
};

module.exports = {
  listPromotions,
  listActive,
  savePromotion,
  deletePromotion,
};
