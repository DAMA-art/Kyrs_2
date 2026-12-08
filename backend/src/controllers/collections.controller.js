const db = require('../config/db');

const replaceItems = async (collectionId, contentIds = []) => {
  await db.query(`DELETE FROM collection_content WHERE collection_id = $1`, [collectionId]);
  for (let i = 0; i < contentIds.length; i += 1) {
    await db.query(
      `INSERT INTO collection_content (collection_id, content_id, sort_order)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [collectionId, contentIds[i], i + 1]
    );
  }
};

const getCollections = async (req, res, next) => {
  try {
    const roles = req.user?.roles || [];
    const viewerOnly = roles.includes('viewer')
      && !roles.some((role) => ['admin', 'content_manager', 'billing', 'marketer'].includes(role));
    const params = [];
    const conditions = [];
    if (req.query.type) {
      params.push(req.query.type);
      conditions.push(`c.collection_type = $${params.length}`);
    }
    if (req.query.search) {
      params.push(`%${req.query.search}%`);
      conditions.push(`c.title ILIKE $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT
         c.*,
         u.email AS created_by_email,
         COALESCE(
           (SELECT json_agg(json_build_object(
              'content_id', ct.content_id,
              'title', ct.title,
              'release_year', ct.release_year,
              'type_code', ct.content_type,
              'type_name', CASE ct.content_type
                 WHEN 'movie' THEN 'Фильм'
                 WHEN 'series' THEN 'Сериал'
                 WHEN 'documentary' THEN 'Документальный'
                 ELSE ct.content_type
               END,
              'age_rating', ar.rating_code,
              'sort_order', cc.sort_order,
              'genres', COALESCE((
                SELECT json_agg(g.genre_name)
                FROM content_genres cg
                JOIN genres g ON g.genre_id = cg.genre_id
                WHERE cg.content_id = ct.content_id
              ), '[]'::json),
              'poster_url', (
                SELECT ma.url FROM media_assets ma
                WHERE ma.content_id = ct.content_id AND ma.asset_type = 'poster'
                ORDER BY ma.asset_id LIMIT 1
              )
            ) ORDER BY cc.sort_order)
            FROM collection_content cc
            JOIN content ct ON ct.content_id = cc.content_id
            LEFT JOIN age_ratings ar ON ar.rating_id = ct.age_rating_id
            WHERE cc.collection_id = c.collection_id
              ${viewerOnly ? "AND ct.status_id = (SELECT status_id FROM content_statuses WHERE status_code = 'published')" : ''}),
           '[]'
         ) AS items
       FROM collections c
       LEFT JOIN users u ON u.user_id = c.created_by
       ${where}
       ORDER BY c.collection_id`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const createCollection = async (req, res, next) => {
  try {
    const { title, description, collectionType, contentIds = [] } = req.body;
    if (!title || !collectionType) {
      return res.status(400).json({ success: false, message: 'Укажите название и тип подборки' });
    }

    const result = await db.query(
      `INSERT INTO collections (title, description, collection_type, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [title, description || null, collectionType, req.user.id]
    );

    await replaceItems(result.rows[0].collection_id, contentIds);
    res.status(201).json({ success: true, message: 'Подборка создана', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const updateCollection = async (req, res, next) => {
  try {
    const { title, description, collectionType, contentIds } = req.body;
    const result = await db.query(
      `UPDATE collections SET
         title = COALESCE($1, title),
         description = COALESCE($2, description),
         collection_type = COALESCE($3, collection_type)
       WHERE collection_id = $4
       RETURNING *`,
      [title, description, collectionType, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Подборка не найдена' });
    }

    if (Array.isArray(contentIds)) {
      await replaceItems(req.params.id, contentIds);
    }

    res.json({ success: true, message: 'Подборка обновлена', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteCollection = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM collections WHERE collection_id = $1 RETURNING collection_id`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Подборка не найдена' });
    }
    res.json({ success: true, message: 'Подборка удалена' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCollections,
  createCollection,
  updateCollection,
  deleteCollection,
};
