const db = require('../config/db');

const getAuditLogs = async ({ page = 1, limit = 50, userId, actionType, tableName }) => {
  const offset = (page - 1) * limit;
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
  if (tableName) {
    conditions.push(`a.table_name = $${idx++}`);
    params.push(tableName);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await db.query(`SELECT COUNT(*) FROM audit_log a ${where}`, params);
  const total = parseInt(countResult.rows[0].count);

  const result = await db.query(
    `SELECT 
       a.*,
       u.email, u.first_name, u.last_name
     FROM audit_log a
     LEFT JOIN users u ON u.user_id = a.user_id
     ${where}
     ORDER BY a.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, offset]
  );

  return {
    data: result.rows,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getAuditLogById = async (id) => {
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
    const error = new Error('Запись аудита не найдена');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

module.exports = {
  getAuditLogs,
  getAuditLogById,
};