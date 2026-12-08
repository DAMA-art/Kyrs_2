const db = require('../config/db');

const TYPE_NAME_SQL = `CASE c.content_type
  WHEN 'movie' THEN 'Фильм'
  WHEN 'series' THEN 'Сериал'
  WHEN 'documentary' THEN 'Документальный'
  ELSE c.content_type
END`;

const publishedContent = async (contentId) => {
  const result = await db.query(
    `SELECT c.content_id
     FROM content c
     JOIN content_statuses cs ON cs.status_id = c.status_id
     WHERE c.content_id = $1 AND cs.status_code = 'published'`,
    [contentId]
  );
  return result.rows[0] || null;
};

const getFavorites = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         c.content_id, c.title, c.release_year, c.description,
         c.duration_min, c.content_type, c.content_type AS type_code,
         ${TYPE_NAME_SQL} AS type_name,
         ar.rating_code AS age_rating,
         co.country_name,
         f.added_at,
         COALESCE(
           (SELECT json_agg(g.genre_name)
            FROM content_genres cg
            JOIN genres g ON g.genre_id = cg.genre_id
            WHERE cg.content_id = c.content_id), '[]'
         ) AS genres,
         (
           SELECT ma.url FROM media_assets ma
           WHERE ma.content_id = c.content_id AND ma.asset_type = 'poster'
           ORDER BY ma.asset_id LIMIT 1
         ) AS poster_url
       FROM favorites f
       JOIN content c ON c.content_id = f.content_id
       LEFT JOIN age_ratings ar ON ar.rating_id = c.age_rating_id
       LEFT JOIN countries co ON co.country_id = c.country_id
       WHERE f.user_id = $1
       ORDER BY f.added_at DESC, c.content_id`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const getFavoriteStatus = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT 1 FROM favorites WHERE user_id = $1 AND content_id = $2`,
      [req.user.id, req.params.contentId]
    );
    res.json({ success: true, data: { favorite: result.rows.length > 0 } });
  } catch (error) {
    next(error);
  }
};

const addFavorite = async (req, res, next) => {
  try {
    const contentId = Number(req.params.contentId);
    const content = await publishedContent(contentId);
    if (!content) {
      return res.status(404).json({ success: false, message: 'Фильм не найден' });
    }
    await db.query(
      `INSERT INTO favorites (user_id, content_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, content_id) DO NOTHING`,
      [req.user.id, contentId]
    );
    res.json({ success: true, message: 'Добавлено в избранное', data: { favorite: true } });
  } catch (error) {
    next(error);
  }
};

const removeFavorite = async (req, res, next) => {
  try {
    await db.query(
      `DELETE FROM favorites WHERE user_id = $1 AND content_id = $2`,
      [req.user.id, req.params.contentId]
    );
    res.json({ success: true, message: 'Убрано из избранного', data: { favorite: false } });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFavorites,
  getFavoriteStatus,
  addFavorite,
  removeFavorite,
};
