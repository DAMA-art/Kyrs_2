const db = require('../config/db');

const getUsers = async ({ page = 1, limit = 20, search = '' }) => {
  const offset = (page - 1) * limit;
  let whereClause = '';
  const params = [];

  if (search) {
    whereClause = `WHERE email ILIKE $1 OR first_name ILIKE $1 OR last_name ILIKE $1`;
    params.push(`%${search}%`);
  }

  const countResult = await db.query(`SELECT COUNT(*) FROM users ${whereClause}`, params);
  const total = parseInt(countResult.rows[0].count);

  const dataParams = [...params, limit, offset];
  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;

  const result = await db.query(
    `SELECT 
       u.user_id, u.email, u.first_name, u.last_name, u.phone,
       u.is_blocked, u.created_at, u.last_login,
       COALESCE(
         json_agg(
           json_build_object('role_code', r.role_code, 'role_name', r.role_name)
         ) FILTER (WHERE r.role_id IS NOT NULL), '[]'
       ) AS roles
     FROM users u
     LEFT JOIN user_roles ur ON ur.user_id = u.user_id
     LEFT JOIN roles r ON r.role_id = ur.role_id
     ${whereClause}
     GROUP BY u.user_id
     ORDER BY u.created_at DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    dataParams
  );

  return {
    data: result.rows,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getUserById = async (id) => {
  const result = await db.query(
    `SELECT 
       u.user_id, u.email, u.first_name, u.last_name, u.phone,
       u.birth_date, u.is_blocked, u.consent_personal_data,
       u.created_at, u.last_login,
       COALESCE(
         json_agg(
           json_build_object('role_id', r.role_id, 'role_code', r.role_code, 'role_name', r.role_name)
         ) FILTER (WHERE r.role_id IS NOT NULL), '[]'
       ) AS roles
     FROM users u
     LEFT JOIN user_roles ur ON ur.user_id = u.user_id
     LEFT JOIN roles r ON r.role_id = ur.role_id
     WHERE u.user_id = $1
     GROUP BY u.user_id`,
    [id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Пользователь не найден');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const updateUser = async (id, { firstName, lastName, phone, birthDate, isBlocked }) => {
  const result = await db.query(
    `UPDATE users SET
       first_name = COALESCE($1, first_name),
       last_name = COALESCE($2, last_name),
       phone = COALESCE($3, phone),
       birth_date = COALESCE($4, birth_date),
       is_blocked = COALESCE($5, is_blocked),
       updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $6
     RETURNING user_id, email, first_name, last_name, phone, is_blocked, updated_at`,
    [firstName, lastName, phone, birthDate, isBlocked, id]
  );

  if (result.rows.length === 0) {
    const error = new Error('Пользователь не найден');
    error.status = 404;
    throw error;
  }

  return result.rows[0];
};

const assignRole = async (userId, roleId) => {
  await db.query(
    `INSERT INTO user_roles (user_id, role_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, role_id) DO NOTHING`,
    [userId, roleId]
  );
};

const removeRole = async (userId, roleId) => {
  await db.query(
    `DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2`,
    [userId, roleId]
  );
};

const getRoles = async () => {
  const result = await db.query(`SELECT * FROM roles ORDER BY role_id`);
  return result.rows;
};

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  assignRole,
  removeRole,
  getRoles,
};