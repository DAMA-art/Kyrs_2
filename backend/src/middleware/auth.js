const { verifyToken } = require('../utils/jwt');
const db = require('../config/db');

/**
 * Проверка JWT и загрузка пользователя + ролей
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Токен отсутствует или неверный формат',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    const userResult = await db.query(
      `SELECT user_id, email, first_name, last_name, is_blocked 
       FROM users WHERE user_id = $1`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Пользователь не найден',
      });
    }

    const user = userResult.rows[0];

    if (user.is_blocked) {
      return res.status(403).json({
        success: false,
        message: 'Аккаунт заблокирован',
      });
    }

    const rolesResult = await db.query(
      `SELECT r.role_code, r.role_name
       FROM user_roles ur
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = $1`,
      [user.user_id]
    );

    req.user = {
      id: user.user_id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      roles: rolesResult.rows.map((r) => r.role_code),
    };

    await db.runWithUser(user.user_id, () => new Promise((resolve) => {
      const done = () => resolve();
      res.once('finish', done);
      res.once('close', done);
      next();
    }));
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Токен истёк',
      });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Невалидный токен',
      });
    }
    next(error);
  }
};

/**
 * Проверка ролей (RBAC)
 * @param  {...string} allowedRoles
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Не авторизован',
      });
    }

    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));

    if (!hasRole) {
      return res.status(403).json({
        success: false,
        message: 'Недостаточно прав доступа',
      });
    }

    next();
  };
};

const authorizeGrant = (code, ...extraRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Не авторизован' });
  }
  if (req.user.roles.includes('admin') || req.user.roles.some((role) => extraRoles.includes(role))) {
    return next();
  }
  const { codesForRoles } = require('../services/securityStore');
  if (codesForRoles(req.user.roles).includes(code)) return next();
  return res.status(403).json({ success: false, message: 'Недостаточно прав доступа' });
};

module.exports = {
  authenticate,
  authorize,
  authorizeGrant,
};