const db = require('../config/db');

const getReviews = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (req.query.rating) {
      params.push(Number(req.query.rating));
      conditions.push(`r.rating = $${params.length}`);
    }
    if (req.query.search) {
      params.push(`%${req.query.search}%`);
      conditions.push(`(c.title ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await db.query(
      `SELECT COUNT(*) FROM reviews r
       JOIN users u ON u.user_id = r.user_id
       JOIN content c ON c.content_id = r.content_id
       ${where}`,
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await db.query(
      `SELECT
         r.*,
         u.email,
         c.title AS content_title
       FROM reviews r
       JOIN users u ON u.user_id = r.user_id
       JOIN content c ON c.content_id = r.content_id
       ${where}
       ORDER BY r.review_id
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

const setApproval = async (req, res, next) => {
  try {
    const isApproved = Boolean(req.body.isApproved);
    const result = await db.query(
      `UPDATE reviews SET is_approved = $1 WHERE review_id = $2 RETURNING *`,
      [isApproved, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Отзыв не найден' });
    }
    res.json({ success: true, message: 'Статус отзыва обновлён', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const listForContent = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         r.review_id,
         r.rating,
         r.review_text,
         r.created_at,
         r.user_id,
         u.first_name,
         u.last_name
       FROM reviews r
       JOIN users u ON u.user_id = r.user_id
       WHERE r.content_id = $1
       ORDER BY r.created_at DESC, r.review_id DESC`,
      [req.params.contentId]
    );
    const mine = result.rows.find((row) => Number(row.user_id) === Number(req.user.id)) || null;
    res.json({ success: true, data: result.rows, mine });
  } catch (error) {
    next(error);
  }
};

const createReview = async (req, res, next) => {
  try {
    const contentId = Number(req.body.contentId);
    const rating = Number(req.body.rating);
    const reviewText = String(req.body.reviewText || '').trim();

    if (!Number.isInteger(contentId) || contentId <= 0) {
      return res.status(400).json({ success: false, message: 'Выберите фильм' });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
      return res.status(400).json({ success: false, message: 'Оценка от 1 до 10' });
    }
    if (reviewText.length < 3) {
      return res.status(400).json({ success: false, message: 'Напишите отзыв хотя бы в несколько слов' });
    }

    const content = await db.query(
      `SELECT c.content_id
       FROM content c
       JOIN content_statuses cs ON cs.status_id = c.status_id
       WHERE c.content_id = $1 AND cs.status_code = 'published'`,
      [contentId]
    );
    if (content.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Фильм не найден' });
    }

    const saved = await db.query(
      `INSERT INTO reviews (user_id, content_id, rating, review_text)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, content_id)
       DO UPDATE SET rating = EXCLUDED.rating, review_text = EXCLUDED.review_text, created_at = CURRENT_TIMESTAMP
       RETURNING review_id, rating, review_text, created_at, user_id`,
      [req.user.id, contentId, rating, reviewText]
    );

    res.json({ success: true, message: 'Отзыв сохранён', data: saved.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteReview = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM reviews WHERE review_id = $1 RETURNING review_id`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Отзыв не найден' });
    }
    res.json({ success: true, message: 'Отзыв удалён' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getReviews,
  listForContent,
  createReview,
  setApproval,
  deleteReview,
};
