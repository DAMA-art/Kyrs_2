const db = require('../config/db');

const getPeople = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    const params = [];
    const conditions = [];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`p.full_name ILIKE $${params.length}`);
    }
    if (req.query.roleType) {
      params.push(req.query.roleType);
      conditions.push(`EXISTS (
        SELECT 1 FROM content_people cp
        WHERE cp.person_id = p.person_id AND cp.role_type = $${params.length}
      )`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await db.query(`SELECT COUNT(*) FROM people p ${where}`, params);
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await db.query(
      `SELECT p.* FROM people p ${where}
       ORDER BY p.person_id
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

const createPerson = async (req, res, next) => {
  try {
    const { fullName, birthDate } = req.body;
    if (!fullName) {
      return res.status(400).json({ success: false, message: 'Укажите имя' });
    }

    const result = await db.query(
      `INSERT INTO people (full_name, birth_date)
       VALUES ($1, $2) RETURNING *`,
      [fullName, birthDate || null]
    );

    res.status(201).json({ success: true, message: 'Человек добавлен', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const updatePerson = async (req, res, next) => {
  try {
    const { fullName, birthDate } = req.body;
    const result = await db.query(
      `UPDATE people SET
         full_name = COALESCE($1, full_name),
         birth_date = COALESCE($2, birth_date)
       WHERE person_id = $3
       RETURNING *`,
      [fullName, birthDate, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Человек не найден' });
    }

    res.json({ success: true, message: 'Данные обновлены', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deletePerson = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM people WHERE person_id = $1 RETURNING person_id`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Человек не найден' });
    }
    res.json({ success: true, message: 'Удалено' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPeople,
  createPerson,
  updatePerson,
  deletePerson,
};
