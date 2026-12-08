/**
 * Форматирование ответа с пагинацией
 */
const paginate = (data, page, limit, total) => {
  return {
    data,
    meta: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Безопасный парсинг числа
 */
const toInt = (value, defaultValue = null) => {
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? defaultValue : parsed;
};

/**
 * Проверка, является ли значение пустым
 */
const isEmpty = (value) => {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0)
  );
};

/**
 * Успешный ответ
 */
const success = (res, data = null, message = 'OK', status = 200) => {
  return res.status(status).json({
    success: true,
    message,
    data,
  });
};

/**
 * Ответ с ошибкой
 */
const error = (res, message = 'Ошибка', status = 400, errors = null) => {
  const payload = {
    success: false,
    message,
  };
  if (errors) payload.errors = errors;
  return res.status(status).json(payload);
};

/**
 * Маскирование email (для логов/аудита)
 */
const maskEmail = (email) => {
  if (!email || !email.includes('@')) return email;
  const [name, domain] = email.split('@');
  const maskedName = name.length <= 2 ? '*'.repeat(name.length) : name[0] + '*'.repeat(name.length - 2) + name[name.length - 1];
  return `${maskedName}@${domain}`;
};

/**
 * Генерация случайного кода (для промокодов и т.п.)
 */
const generateCode = (length = 8) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

module.exports = {
  paginate,
  toInt,
  isEmpty,
  success,
  error,
  maskEmail,
  generateCode,
};