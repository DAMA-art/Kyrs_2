const db = require('../config/db');

const STAFF = ['admin', 'content_manager', 'billing'];

const canPlay = async (user) => {
  if ((user.roles || []).some((role) => STAFF.includes(role))) return true;
  const result = await db.query(
    `SELECT 1
     FROM subscriptions s
     JOIN sub_statuses ss ON ss.status_id = s.status_id
     WHERE s.user_id = $1
       AND s.end_date >= CURRENT_DATE
       AND ss.status_code IN ('active', 'trial', 'cancelled')
     LIMIT 1`,
    [user.id]
  );
  return result.rows.length > 0;
};

const listMine = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         latest.view_id,
         latest.content_id,
         latest.episode_id,
         latest.position_sec,
         latest.quality,
         latest.viewed_at,
         c.title,
         c.release_year,
         c.content_type AS type_code,
         e.title AS episode_title,
         e.episode_number,
         s.season_number
       FROM (
         SELECT DISTINCT ON (vh.content_id, COALESCE(vh.episode_id, 0))
           vh.view_id, vh.content_id, vh.episode_id, vh.position_sec, vh.quality, vh.viewed_at
         FROM view_history vh
         WHERE vh.user_id = $1
         ORDER BY vh.content_id, COALESCE(vh.episode_id, 0), vh.viewed_at DESC
       ) latest
       JOIN content c ON c.content_id = latest.content_id
       LEFT JOIN episodes e ON e.episode_id = latest.episode_id
       LEFT JOIN seasons s ON s.season_id = e.season_id
       ORDER BY latest.viewed_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const continueWatching = async (req, res, next) => {
  try {
    const contentId = Number(req.query.contentId);
    const episodeId = req.query.episodeId ? Number(req.query.episodeId) : null;
    const allowed = await canPlay(req.user);
    if (!contentId) {
      return res.status(400).json({ success: false, message: 'Не указан фильм' });
    }
    const result = await db.query(
      `SELECT position_sec, quality, viewed_at
       FROM view_history
       WHERE user_id = $1
         AND content_id = $2
         AND episode_id IS NOT DISTINCT FROM $3::int
       ORDER BY viewed_at DESC
       LIMIT 1`,
      [req.user.id, contentId, episodeId]
    );
    const row = result.rows[0];
    res.json({
      success: true,
      data: {
        allowed,
        positionSec: row ? row.position_sec : 0,
        quality: row?.quality || null,
        viewedAt: row?.viewed_at || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

const saveProgress = async (req, res, next) => {
  try {
    const contentId = Number(req.body.contentId);
    const episodeId = req.body.episodeId ? Number(req.body.episodeId) : null;
    const positionSec = Math.max(0, Math.floor(Number(req.body.positionSec) || 0));
    const quality = String(req.body.quality || '720p').slice(0, 10);
    if (!contentId) {
      return res.status(400).json({ success: false, message: 'Не указан фильм' });
    }
    if (!(await canPlay(req.user))) {
      return res.status(403).json({ success: false, message: 'Для просмотра нужна действующая подписка' });
    }
    const content = await db.query(`SELECT content_id FROM content WHERE content_id = $1`, [contentId]);
    if (!content.rows[0]) {
      return res.status(404).json({ success: false, message: 'Фильм не найден' });
    }
    const result = await db.query(
      `INSERT INTO view_history (user_id, content_id, episode_id, position_sec, quality)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING view_id, position_sec, quality, viewed_at`,
      [req.user.id, contentId, episodeId, positionSec, quality]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listMine,
  continueWatching,
  saveProgress,
};
