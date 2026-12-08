const db = require('../config/db');

const getPromocodes = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];
    if (req.query.search) {
      params.push(`%${req.query.search}%`);
      conditions.push(`code ILIKE $${params.length}`);
    }
    if (req.query.active === 'true' || req.query.active === 'false') {
      params.push(req.query.active === 'true');
      conditions.push(`is_active = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await db.query(`SELECT COUNT(*) FROM promocodes ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    const result = await db.query(
      `SELECT
         p.*,
         (SELECT COUNT(*) FROM promocode_usages pu WHERE pu.promocode_id = p.promocode_id) AS used_count
       FROM promocodes p
       ${where}
       ORDER BY p.promocode_id
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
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

const getPromocodeById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(`SELECT * FROM promocodes WHERE promocode_id = $1`, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Промокод не найден' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const createPromocode = async (req, res, next) => {
  try {
    const {
      code, discountType, discountValue, usageLimit, maxUses,
      validFrom, validTo, isActive,
    } = req.body;

    const result = await db.query(
      `INSERT INTO promocodes (
         code, discount_type, discount_value, usage_limit, valid_from, valid_to, is_active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        code, discountType, discountValue, usageLimit || maxUses || null,
        validFrom || null, validTo || null, isActive ?? true,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Промокод создан',
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const updatePromocode = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      code, discountType, discountValue, usageLimit, maxUses,
      validFrom, validTo, isActive,
    } = req.body;

    const result = await db.query(
      `UPDATE promocodes SET
         code = COALESCE($1, code),
         discount_type = COALESCE($2, discount_type),
         discount_value = COALESCE($3, discount_value),
         usage_limit = COALESCE($4, usage_limit),
         valid_from = COALESCE($5, valid_from),
         valid_to = COALESCE($6, valid_to),
         is_active = COALESCE($7, is_active)
       WHERE promocode_id = $8
       RETURNING *`,
      [code, discountType, discountValue, usageLimit ?? maxUses, validFrom, validTo, isActive, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Промокод не найден' });
    }

    res.json({ success: true, message: 'Промокод обновлён', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deletePromocode = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `DELETE FROM promocodes WHERE promocode_id = $1 RETURNING promocode_id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Промокод не найден' });
    }

    res.json({ success: true, message: 'Промокод удалён' });
  } catch (error) {
    next(error);
  }
};

const checkPromocode = async (req, res, next) => {
  try {
    const { code } = req.body;

    const result = await db.query(
      `SELECT * FROM promocodes
       WHERE code = $1
         AND is_active = TRUE
         AND (valid_from IS NULL OR valid_from <= CURRENT_DATE)
         AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
         AND (usage_limit IS NULL OR (
           SELECT COUNT(*) FROM promocode_usages pu WHERE pu.promocode_id = promocodes.promocode_id
         ) < usage_limit)`,
      [code]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Промокод недействителен или истёк',
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPromocodes,
  getPromocodeById,
  createPromocode,
  updatePromocode,
  deletePromocode,
  checkPromocode,
};