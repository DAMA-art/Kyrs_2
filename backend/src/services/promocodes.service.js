const db = require('../config/db');

const getPromocodes = async ({ page = 1, limit = 20 }) => {
  const offset = (page - 1) * limit;

  const countResult = await db.query(`SELECT COUNT(*) FROM promocodes`);
  const total = parseInt(countResult.rows[0].count);

  const result = await db.query(
    `SELECT * FROM promocodes ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  return {
    data: result.rows,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getPromocodeById = async (id) => {
  const result = await db.query(`SELECT * FROM promocodes WHERE promocode_id = $1`, [id]);

  if (result.rows.length === 0) {
    const error = new Error('Промокод не найден');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const createPromocode = async (data) => {
  const { code, discountType, discountValue, maxUses, validFrom, validTo, isActive } = data;

  const result = await db.query(
    `INSERT INTO promocodes (
       code, discount_type, discount_value, max_uses, valid_from, valid_to, is_active
     ) VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [code, discountType, discountValue, maxUses || null, validFrom || null, validTo || null, isActive ?? true]
  );

  return result.rows[0];
};

const updatePromocode = async (id, data) => {
  const { code, discountType, discountValue, maxUses, validFrom, validTo, isActive } = data;

  const result = await db.query(
    `UPDATE promocodes SET
       code = COALESCE($1, code),
       discount_type = COALESCE($2, discount_type),
       discount_value = COALESCE($3, discount_value),
       max_uses = COALESCE($4, max_uses),
       valid_from = COALESCE($5, valid_from),
       valid_to = COALESCE($6, valid_to),
       is_active = COALESCE($7, is_active)
     WHERE promocode_id = $8
     RETURNING *`,
    [code, discountType, discountValue, maxUses, validFrom, validTo, isActive, id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Промокод не найден');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const deletePromocode = async (id) => {
  const result = await db.query(
    `DELETE FROM promocodes WHERE promocode_id = $1 RETURNING promocode_id`,
    [id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Промокод не найден');
    error.status = 404;
    throw error;
  }
};

const checkPromocode = async (code) => {
  const result = await db.query(
    `SELECT * FROM promocodes
     WHERE code = $1
       AND is_active = TRUE
       AND (valid_from IS NULL OR valid_from <= CURRENT_DATE)
       AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
       AND (max_uses IS NULL OR used_count < max_uses)`,
    [code]
  );

  if (result.rows.length === 0) {
    const error = new Error('Промокод недействителен или истёк');
    error.status = 400;
    throw error;
  }

  return result.rows[0];
};

module.exports = {
  getPromocodes,
  getPromocodeById,
  createPromocode,
  updatePromocode,
  deletePromocode,
  checkPromocode,
};