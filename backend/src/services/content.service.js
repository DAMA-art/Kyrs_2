const db = require('../config/db');

const getContentList = async ({ page = 1, limit = 20, search, typeId, statusId, genreId }) => {
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];
  let paramIdx = 1;

  if (search) {
    conditions.push(`(c.title ILIKE $${paramIdx} OR c.original_title ILIKE $${paramIdx})`);
    params.push(`%${search}%`);
    paramIdx++;
  }
  if (typeId) {
    conditions.push(`c.type_id = $${paramIdx}`);
    params.push(typeId);
    paramIdx++;
  }
  if (statusId) {
    conditions.push(`c.status_id = $${paramIdx}`);
    params.push(statusId);
    paramIdx++;
  }
  if (genreId) {
    conditions.push(`EXISTS (
      SELECT 1 FROM content_genres cg WHERE cg.content_id = c.content_id AND cg.genre_id = $${paramIdx}
    )`);
    params.push(genreId);
    paramIdx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await db.query(`SELECT COUNT(*) FROM content c ${whereClause}`, params);
  const total = parseInt(countResult.rows[0].count);

  const result = await db.query(
    `SELECT 
       c.content_id, c.title, c.original_title, c.release_year,
       c.duration_min, c.imdb_rating, c.created_at,
       ct.type_name, cs.status_name, ar.rating_code AS age_rating,
       co.country_name,
       COALESCE(
         (SELECT json_agg(g.genre_name)
          FROM content_genres cg
          JOIN genres g ON g.genre_id = cg.genre_id
          WHERE cg.content_id = c.content_id), '[]'
       ) AS genres
     FROM content c
     JOIN content_types ct ON ct.type_id = c.type_id
     JOIN content_statuses cs ON cs.status_id = c.status_id
     LEFT JOIN age_ratings ar ON ar.rating_id = c.age_rating_id
     LEFT JOIN countries co ON co.country_id = c.country_id
     ${whereClause}
     ORDER BY c.created_at DESC
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limit, offset]
  );

  return {
    data: result.rows,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getContentById = async (id) => {
  const result = await db.query(
    `SELECT 
       c.*,
       ct.type_name, ct.type_code,
       cs.status_name, cs.status_code,
       ar.rating_code AS age_rating, ar.description AS age_description,
       co.country_name
     FROM content c
     JOIN content_types ct ON ct.type_id = c.type_id
     JOIN content_statuses cs ON cs.status_id = c.status_id
     LEFT JOIN age_ratings ar ON ar.rating_id = c.age_rating_id
     LEFT JOIN countries co ON co.country_id = c.country_id
     WHERE c.content_id = $1`,
    [id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Контент не найден');
    error.status = 404;
    throw error;
  }

  const [genres, people, media, seasons] = await Promise.all([
    db.query(
      `SELECT g.genre_id, g.genre_name FROM content_genres cg
       JOIN genres g ON g.genre_id = cg.genre_id WHERE cg.content_id = $1`,
      [id]
    ),
    db.query(
      `SELECT p.person_id, p.full_name, cp.role_type, cp.character_name
       FROM content_people cp JOIN people p ON p.person_id = cp.person_id
       WHERE cp.content_id = $1`,
      [id]
    ),
    db.query(`SELECT * FROM media_assets WHERE content_id = $1 ORDER BY sort_order`, [id]),
    db.query(`SELECT * FROM seasons WHERE content_id = $1 ORDER BY season_number`, [id]),
  ]);

  return {
    ...result.rows[0],
    genres: genres.rows,
    people: people.rows,
    media: media.rows,
    seasons: seasons.rows,
  };
};

const createContent = async (data) => {
  const {
    title, originalTitle, description, releaseYear, durationMin,
    countryId, ageRatingId, typeId, statusId, imdbRating, genreIds = [],
  } = data;

  const result = await db.query(
    `INSERT INTO content (
       title, original_title, description, release_year, duration_min,
       country_id, age_rating_id, type_id, status_id, imdb_rating
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [
      title, originalTitle || null, description || null, releaseYear || null,
      durationMin || null, countryId || null, ageRatingId || null,
      typeId, statusId, imdbRating || null,
    ]
  );

  const content = result.rows[0];

  if (genreIds.length > 0) {
    for (const genreId of genreIds) {
      await db.query(
        `INSERT INTO content_genres (content_id, genre_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [content.content_id, genreId]
      );
    }
  }

  return content;
};

const updateContent = async (id, data) => {
  const {
    title, originalTitle, description, releaseYear, durationMin,
    countryId, ageRatingId, typeId, statusId, imdbRating,
  } = data;

  const result = await db.query(
    `UPDATE content SET
       title = COALESCE($1, title),
       original_title = COALESCE($2, original_title),
       description = COALESCE($3, description),
       release_year = COALESCE($4, release_year),
       duration_min = COALESCE($5, duration_min),
       country_id = COALESCE($6, country_id),
       age_rating_id = COALESCE($7, age_rating_id),
       type_id = COALESCE($8, type_id),
       status_id = COALESCE($9, status_id),
       imdb_rating = COALESCE($10, imdb_rating),
       updated_at = CURRENT_TIMESTAMP
     WHERE content_id = $11
     RETURNING *`,
    [
      title, originalTitle, description, releaseYear, durationMin,
      countryId, ageRatingId, typeId, statusId, imdbRating, id,
    ]
  );

  if (result.rows.length === 0) {
    const error = new Error('Контент не найден');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const deleteContent = async (id) => {
  const result = await db.query(
    `DELETE FROM content WHERE content_id = $1 RETURNING content_id`,
    [id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Контент не найден');
    error.status = 404;
    throw error;
  }
};

module.exports = {
  getContentList,
  getContentById,
  createContent,
  updateContent,
  deleteContent,
};