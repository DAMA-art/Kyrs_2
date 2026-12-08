const bcrypt = require('bcrypt');
const db = require('../config/db');
const { generateToken } = require('../utils/jwt');

const register = async ({ email, password, firstName, lastName, phone }) => {
  const exists = await db.query('SELECT user_id FROM users WHERE email = $1', [email]);
  if (exists.rows.length > 0) {
    const error = new Error('Пользователь с таким email уже существует');
    error.status = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await db.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, phone, consent_personal_data)
     VALUES ($1, $2, $3, $4, $5, true)
     RETURNING user_id, email, first_name, last_name, created_at`,
    [email, passwordHash, firstName || null, lastName || null, phone || null]
  );

  const user = result.rows[0];

  const roleResult = await db.query(`SELECT role_id FROM roles WHERE role_code = 'viewer'`);
  if (roleResult.rows.length > 0) {
    await db.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)`,
      [user.user_id, roleResult.rows[0].role_id]
    );
  }

  const token = generateToken({ userId: user.user_id });

  return {
    user: {
      id: user.user_id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
    },
    token,
  };
};

const login = async ({ email, password }) => {
  const result = await db.query(
    `SELECT user_id, email, password_hash, first_name, last_name, is_blocked
     FROM users WHERE email = $1`,
    [email]
  );

  if (result.rows.length === 0) {
    const error = new Error('Неверный email или пароль');
    error.status = 401;
    throw error;
  }

  const user = result.rows[0];

  if (user.is_blocked) {
    const error = new Error('Аккаунт заблокирован');
    error.status = 403;
    throw error;
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    const error = new Error('Неверный email или пароль');
    error.status = 401;
    throw error;
  }

  await db.query(
    `UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = $1`,
    [user.user_id]
  );

  const rolesResult = await db.query(
    `SELECT r.role_code, r.role_name
     FROM user_roles ur
     JOIN roles r ON r.role_id = ur.role_id
     WHERE ur.user_id = $1`,
    [user.user_id]
  );

  const token = generateToken({ userId: user.user_id });

  return {
    user: {
      id: user.user_id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      roles: rolesResult.rows.map((r) => r.role_code),
    },
    token,
  };
};

module.exports = {
  register,
  login,
};