const bcrypt = require('bcrypt');
const db = require('../config/db');
const { generateToken } = require('../utils/jwt');
const { openSession, touchSession, closeSession } = require('../services/presence.service');

const register = async (req, res, next) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body;

    const exists = await db.query('SELECT user_id FROM users WHERE email = $1', [email]);
    if (exists.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Пользователь с таким email уже существует',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await db.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone, pd_consent)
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
    const sessionId = openSession(user.user_id);

    res.status(201).json({
      success: true,
      message: 'Регистрация успешна',
      data: {
        user: {
          id: user.user_id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
        },
        token,
        sessionId,
      },
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await db.query(
      `SELECT user_id, email, password_hash, first_name, last_name, is_blocked
       FROM users WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Неверный email или пароль',
      });
    }

    const user = result.rows[0];

    if (user.is_blocked) {
      return res.status(403).json({
        success: false,
        message: 'Аккаунт заблокирован',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Неверный email или пароль',
      });
    }

    const rolesResult = await db.query(
      `SELECT r.role_code, r.role_name
       FROM user_roles ur
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = $1`,
      [user.user_id]
    );

    const token = generateToken({ userId: user.user_id });
    const sessionId = openSession(user.user_id);

    db.query(
      `INSERT INTO audit_log (user_id, action_type, entity_name, entity_id, new_value)
       VALUES ($1, 'LOGIN', 'Пользователь', $1, 'Успешный вход')`,
      [user.user_id]
    ).catch(() => {});

    res.json({
      success: true,
      message: 'Успешный вход',
      data: {
        user: {
          id: user.user_id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          roles: rolesResult.rows.map((r) => r.role_code),
        },
        token,
        sessionId,
      },
    });
  } catch (error) {
    next(error);
  }
};

const profileSelect = `
  SELECT user_id, email, first_name, last_name, phone, pd_consent, created_at
  FROM users WHERE user_id = $1
`;

const toProfile = (row, roles) => ({
  id: row.user_id,
  email: row.email,
  firstName: row.first_name,
  lastName: row.last_name,
  phone: row.phone,
  pdConsent: row.pd_consent,
  createdAt: row.created_at,
  roles,
});

const presence = (req, res) => {
  const current = req.get('x-session-id');
  const sessionId = touchSession(current) ? current : openSession(req.user.id);
  res.json({ success: true, data: { sessionId } });
};

const logout = (req, res) => {
  closeSession(req.get('x-session-id'));
  res.json({ success: true, message: 'Выход выполнен' });
};

const me = async (req, res, next) => {
  try {
    const result = await db.query(profileSelect, [req.user.id]);
    res.json({ success: true, data: toProfile(result.rows[0], req.user.roles) });
  } catch (error) {
    next(error);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const { firstName, lastName, phone, currentPassword, newPassword } = req.body;

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ success: false, message: 'Введите текущий пароль' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ success: false, message: 'Новый пароль должен быть не короче 6 символов' });
      }
      const current = await db.query('SELECT password_hash FROM users WHERE user_id = $1', [req.user.id]);
      const matches = await bcrypt.compare(currentPassword, current.rows[0].password_hash);
      if (!matches) {
        return res.status(400).json({ success: false, message: 'Текущий пароль указан неверно' });
      }
      const passwordHash = await bcrypt.hash(newPassword, 12);
      await db.query('UPDATE users SET password_hash = $1 WHERE user_id = $2', [passwordHash, req.user.id]);
    }

    const result = await db.query(
      `UPDATE users SET
         first_name = $1,
         last_name = $2,
         phone = $3
       WHERE user_id = $4
       RETURNING user_id, email, first_name, last_name, phone, pd_consent, created_at`,
      [
        firstName || null,
        lastName || null,
        phone || null,
        req.user.id,
      ]
    );

    res.json({
      success: true,
      message: 'Профиль обновлён',
      data: toProfile(result.rows[0], req.user.roles),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  presence,
  logout,
  me,
  updateMe,
};