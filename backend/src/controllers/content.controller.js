const db = require('../config/db');

const STAFF_ROLES = ['admin', 'content_manager', 'marketer', 'billing'];

const TYPE_NAME_SQL = `CASE c.content_type
         WHEN 'movie' THEN 'Фильм'
         WHEN 'series' THEN 'Сериал'
         WHEN 'documentary' THEN 'Документальный'
         ELSE c.content_type
       END`;

const isViewerOnly = (user) => {
  const roles = user?.roles || [];
  return roles.includes('viewer') && !roles.some((role) => STAFF_ROLES.includes(role));
};

const getContentList = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { search, typeId, statusId, genreId, typeCode, age, letter } = req.query;

    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (search) {
      conditions.push(`c.title ILIKE $${paramIdx}`);
      params.push(`%${search}%`);
      paramIdx++;
    }
    const contentType = typeCode || typeId;
    if (contentType) {
      conditions.push(`c.content_type = $${paramIdx}`);
      params.push(contentType);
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
    if (age) {
      conditions.push(`c.age_rating_id = (SELECT rating_id FROM age_ratings WHERE rating_code = $${paramIdx})`);
      params.push(age);
      paramIdx++;
    }
    if (letter) {
      const value = String(letter).slice(0, 1);
      conditions.push(`left(c.title, 1) IN ($${paramIdx}, $${paramIdx + 1})`);
      params.push(value.toLocaleUpperCase('ru-RU'), value.toLocaleLowerCase('ru-RU'));
      paramIdx += 2;
    }
    if (req.query.published === 'true' || isViewerOnly(req.user)) {
      conditions.push(`c.status_id = (SELECT status_id FROM content_statuses WHERE status_code = 'published')`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await db.query(`SELECT COUNT(*) FROM content c ${whereClause}`, params);
    const total = parseInt(countResult.rows[0].count);

    const dataParams = [...params, limit, offset];

    const result = await db.query(
      `SELECT 
         c.content_id, c.title, c.release_year, c.description,
         c.duration_min, c.content_type, c.content_type AS type_code,
         ${TYPE_NAME_SQL} AS type_name,
         cs.status_name, cs.status_code,
         ar.rating_code AS age_rating,
         co.country_name,
         COALESCE(
           (SELECT json_agg(g.genre_name)
            FROM content_genres cg
            JOIN genres g ON g.genre_id = cg.genre_id
            WHERE cg.content_id = c.content_id), '[]'
         ) AS genres,
         ${POSTER_SQL}
       FROM content c
       JOIN content_statuses cs ON cs.status_id = c.status_id
       LEFT JOIN age_ratings ar ON ar.rating_id = c.age_rating_id
       LEFT JOIN countries co ON co.country_id = c.country_id
       ${whereClause}
       ORDER BY c.content_id
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      dataParams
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

const getContentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT 
         c.*,
         c.content_type AS type_code,
         ${TYPE_NAME_SQL} AS type_name,
         cs.status_name, cs.status_code,
         ar.rating_code AS age_rating, ar.description AS age_description,
         co.country_name
       FROM content c
       JOIN content_statuses cs ON cs.status_id = c.status_id
       LEFT JOIN age_ratings ar ON ar.rating_id = c.age_rating_id
       LEFT JOIN countries co ON co.country_id = c.country_id
       WHERE c.content_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Контент не найден' });
    }

    if (isViewerOnly(req.user) && result.rows[0].status_code !== 'published') {
      return res.status(404).json({ success: false, message: 'Контент не найден' });
    }

    const [genres, people, media, seasons, episodes, videos] = await Promise.all([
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
      db.query(`SELECT * FROM media_assets WHERE content_id = $1 ORDER BY asset_id`, [id]),
      db.query(`SELECT * FROM seasons WHERE content_id = $1 ORDER BY season_number`, [id]),
      db.query(
        `SELECT e.*, s.season_number
         FROM episodes e
         JOIN seasons s ON s.season_id = e.season_id
         WHERE s.content_id = $1
         ORDER BY s.season_number, e.episode_number`,
        [id]
      ),
      db.query(
        `SELECT vf.file_id, vf.content_id, vf.episode_id, vf.quality, vf.url, vf.duration_sec
         FROM video_files vf
         WHERE vf.content_id = $1
            OR vf.episode_id IN (
              SELECT e.episode_id
              FROM episodes e
              JOIN seasons s ON s.season_id = e.season_id
              WHERE s.content_id = $1
            )
         ORDER BY vf.quality`,
        [id]
      ),
    ]);

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        genres: genres.rows,
        people: people.rows,
        media: media.rows,
        seasons: seasons.rows,
        episodes: episodes.rows,
        videos: videos.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

const createContent = async (req, res, next) => {
  try {
    const {
      title, description, releaseYear, durationMin,
      countryId, ageRatingId, contentType, typeCode, statusId, genreIds = [],
    } = req.body;
    const type = contentType || typeCode;

    if (!title || !type || !statusId || !countryId || !ageRatingId) {
      return res.status(400).json({
        success: false,
        message: 'Укажите название, тип, статус, страну и возрастной рейтинг',
      });
    }

    const result = await db.query(
      `INSERT INTO content (
         title, description, release_year, duration_min,
         country_id, age_rating_id, content_type, status_id, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        title, description || null, releaseYear || null,
        durationMin || null, countryId, ageRatingId,
        type, statusId, req.user.id,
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

    res.status(201).json({ success: true, message: 'Контент создан', data: content });
  } catch (error) {
    next(error);
  }
};

const updateContent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      title, description, releaseYear, durationMin,
      countryId, ageRatingId, contentType, typeCode, statusId, genreIds,
    } = req.body;

    const result = await db.query(
      `UPDATE content SET
         title = COALESCE($1, title),
         description = COALESCE($2, description),
         release_year = COALESCE($3, release_year),
         duration_min = COALESCE($4, duration_min),
         country_id = COALESCE($5, country_id),
         age_rating_id = COALESCE($6, age_rating_id),
         content_type = COALESCE($7, content_type),
         status_id = COALESCE($8, status_id)
       WHERE content_id = $9
       RETURNING *`,
      [
        title, description, releaseYear, durationMin,
        countryId, ageRatingId, contentType || typeCode || null, statusId, id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Контент не найден' });
    }

    if (Array.isArray(genreIds)) {
      await db.query(`DELETE FROM content_genres WHERE content_id = $1`, [id]);
      for (const genreId of genreIds) {
        await db.query(
          `INSERT INTO content_genres (content_id, genre_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [id, genreId]
        );
      }
    }

    res.json({ success: true, message: 'Контент обновлён', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteContent = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `DELETE FROM content WHERE content_id = $1 RETURNING content_id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Контент не найден' });
    }

    res.json({ success: true, message: 'Контент удалён' });
  } catch (error) {
    next(error);
  }
};

const getDictionaries = async (req, res, next) => {
  try {
    const [types, statuses, genres, countries, ageRatings] = await Promise.all([
      db.query(`SELECT * FROM (VALUES
        ('movie', 'Фильм'),
        ('series', 'Сериал'),
        ('documentary', 'Документальный')
      ) AS t(type_code, type_name)`),
      db.query('SELECT * FROM content_statuses ORDER BY status_id'),
      db.query('SELECT * FROM genres ORDER BY genre_name'),
      db.query('SELECT * FROM countries ORDER BY country_name'),
      db.query('SELECT * FROM age_ratings ORDER BY rating_id'),
    ]);

    res.json({
      success: true,
      data: {
        types: types.rows,
        statuses: statuses.rows,
        genres: genres.rows,
        countries: countries.rows,
        ageRatings: ageRatings.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

const addSeason = async (req, res, next) => {
  try {
    const { seasonNumber } = req.body;
    const result = await db.query(
      `INSERT INTO seasons (content_id, season_number)
       VALUES ($1, $2) RETURNING *`,
      [req.params.id, seasonNumber]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteSeason = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM seasons WHERE season_id = $1 RETURNING season_id`,
      [req.params.seasonId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Сезон не найден' });
    }
    res.json({ success: true, message: 'Сезон удалён' });
  } catch (error) {
    next(error);
  }
};

const addEpisode = async (req, res, next) => {
  try {
    const { episodeNumber, title, durationMin } = req.body;
    if (!title || !episodeNumber) {
      return res.status(400).json({ success: false, message: 'Укажите номер и название серии' });
    }
    const result = await db.query(
      `INSERT INTO episodes (season_id, episode_number, title, duration_min)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.params.seasonId, episodeNumber, title, durationMin || null]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteEpisode = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM episodes WHERE episode_id = $1 RETURNING episode_id`,
      [req.params.episodeId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Серия не найдена' });
    }
    res.json({ success: true, message: 'Серия удалена' });
  } catch (error) {
    next(error);
  }
};

const addMedia = async (req, res, next) => {
  try {
    const { assetType, url } = req.body;
    if (!assetType || !url) {
      return res.status(400).json({ success: false, message: 'Укажите тип и ссылку' });
    }
    const result = await db.query(
      `INSERT INTO media_assets (content_id, asset_type, url)
       VALUES ($1, $2, $3) RETURNING *`,
      [req.params.id, assetType, url]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteMedia = async (req, res, next) => {
  try {
    const result = await db.query(
      `DELETE FROM media_assets WHERE asset_id = $1 RETURNING asset_id`,
      [req.params.assetId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Материал не найден' });
    }
    res.json({ success: true, message: 'Материал удалён' });
  } catch (error) {
    next(error);
  }
};

const addPersonToContent = async (req, res, next) => {
  try {
    const { personId, roleType, characterName } = req.body;
    if (!personId || !roleType) {
      return res.status(400).json({ success: false, message: 'Укажите человека и роль' });
    }
    await db.query(
      `INSERT INTO content_people (content_id, person_id, role_type, character_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (content_id, person_id, role_type)
       DO UPDATE SET character_name = EXCLUDED.character_name`,
      [req.params.id, personId, roleType, characterName || null]
    );
    res.status(201).json({ success: true, message: 'Участник добавлен' });
  } catch (error) {
    next(error);
  }
};

const removePersonFromContent = async (req, res, next) => {
  try {
    await db.query(
      `DELETE FROM content_people
       WHERE content_id = $1 AND person_id = $2 AND role_type = $3`,
      [req.params.id, req.params.personId, req.params.roleType]
    );
    res.json({ success: true, message: 'Участник удалён' });
  } catch (error) {
    next(error);
  }
};

const POSTER_SQL = `(
  SELECT ma.url FROM media_assets ma
  WHERE ma.content_id = c.content_id AND ma.asset_type = 'poster'
  ORDER BY ma.asset_id LIMIT 1
) AS poster_url`;

const CARD_SQL = `
  c.content_id, c.title, c.release_year, c.duration_min,
  c.content_type, c.content_type AS type_code,
  ${TYPE_NAME_SQL} AS type_name,
  ar.rating_code AS age_rating,
  COALESCE(
    (SELECT json_agg(g.genre_name)
     FROM content_genres cg
     JOIN genres g ON g.genre_id = cg.genre_id
     WHERE cg.content_id = c.content_id),
    '[]'
  ) AS genres,
  ${POSTER_SQL}
`;

const getRecommendations = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const ranked = await db.query(
      `WITH taste AS (
         SELECT cg.genre_id, COUNT(*)::int AS weight
         FROM (
           SELECT content_id FROM favorites WHERE user_id = $1
           UNION ALL
           SELECT content_id FROM view_history WHERE user_id = $1
           UNION ALL
           SELECT content_id FROM reviews WHERE user_id = $1 AND rating >= 7
         ) seen
         JOIN content_genres cg ON cg.content_id = seen.content_id
         GROUP BY cg.genre_id
       )
       SELECT ${CARD_SQL}, COALESCE(SUM(t.weight), 0)::int AS score
       FROM content c
       JOIN content_statuses cs ON cs.status_id = c.status_id AND cs.status_code = 'published'
       LEFT JOIN age_ratings ar ON ar.rating_id = c.age_rating_id
       LEFT JOIN content_genres cg2 ON cg2.content_id = c.content_id
       LEFT JOIN taste t ON t.genre_id = cg2.genre_id
       WHERE NOT EXISTS (
         SELECT 1 FROM view_history vh
         WHERE vh.user_id = $1 AND vh.content_id = c.content_id
       )
       GROUP BY c.content_id, c.title, c.release_year, c.duration_min, c.content_type, ar.rating_code
       ORDER BY score DESC, c.content_id
       LIMIT 12`,
      [userId]
    );

    if (ranked.rows.length > 0) {
      return res.json({ success: true, data: ranked.rows });
    }

    const popular = await db.query(
      `SELECT ${CARD_SQL}, COUNT(vh.view_id)::int AS score
       FROM content c
       JOIN content_statuses cs ON cs.status_id = c.status_id AND cs.status_code = 'published'
       LEFT JOIN age_ratings ar ON ar.rating_id = c.age_rating_id
       LEFT JOIN view_history vh ON vh.content_id = c.content_id
       GROUP BY c.content_id, c.title, c.release_year, c.duration_min, c.content_type, ar.rating_code
       ORDER BY score DESC, c.content_id
       LIMIT 12`
    );
    res.json({ success: true, data: popular.rows });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getContentList,
  getContentById,
  getRecommendations,
  createContent,
  updateContent,
  deleteContent,
  getDictionaries,
  addSeason,
  deleteSeason,
  addEpisode,
  deleteEpisode,
  addMedia,
  deleteMedia,
  addPersonToContent,
  removePersonFromContent,
};