const db = require('../config/db');
const { onlineUserIds } = require('../services/presence.service');

const getAuditLogs = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const { userId, actionType, entityName, tableName } = req.query;

    const conditions = [];
    const params = [];
    let idx = 1;

    if (userId) {
      conditions.push(`a.user_id = $${idx++}`);
      params.push(userId);
    }
    if (actionType) {
      conditions.push(`a.action_type = $${idx++}`);
      params.push(actionType);
    }
    if (entityName || tableName) {
      conditions.push(`a.entity_name = $${idx++}`);
      params.push(entityName || tableName);
    }
    if (req.query.search) {
      conditions.push(`(
        u.email ILIKE $${idx}
        OR COALESCE(u.first_name, '') ILIKE $${idx}
        OR COALESCE(u.last_name, '') ILIKE $${idx}
        OR a.action_type ILIKE $${idx}
        OR a.entity_name ILIKE $${idx}
      )`);
      params.push(`%${req.query.search}%`);
      idx += 1;
    }
    if (req.query.from) {
      conditions.push(`a.created_at >= $${idx++}::date`);
      params.push(req.query.from);
    }
    if (req.query.to) {
      conditions.push(`a.created_at < ($${idx++}::date + interval '1 day')`);
      params.push(req.query.to);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await db.query(
      `SELECT COUNT(*)
       FROM audit_log a
       LEFT JOIN users u ON u.user_id = a.user_id
       ${where}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    const result = await db.query(
      `SELECT 
         a.*,
         u.email, u.first_name, u.last_name
       FROM audit_log a
       LEFT JOIN users u ON u.user_id = a.user_id
       ${where}
       ORDER BY a.created_at DESC, a.log_id DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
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

const getActivity = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT to_char(created_at::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS total
       FROM audit_log
       GROUP BY created_at::date
       ORDER BY created_at::date DESC
       LIMIT 6`
    );
    res.json({
      success: true,
      data: {
        online: onlineUserIds().size,
        days: result.rows.slice().reverse(),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAuditLogById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT 
         a.*,
         u.email, u.first_name, u.last_name
       FROM audit_log a
       LEFT JOIN users u ON u.user_id = a.user_id
       WHERE a.log_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Запись аудита не найдена' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAuditLogs,
  getActivity,
  getAuditLogById,
};