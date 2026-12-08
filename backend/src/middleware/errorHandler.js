const errorHandler = (err, req, res, next) => {
  console.error('❌ Error:', err);

  // Ошибки валидации express-validator
  if (err.name === 'ValidationError' || Array.isArray(err.errors)) {
    return res.status(400).json({
      success: false,
      message: 'Ошибка валидации',
      errors: err.errors || err.message,
    });
  }

  // Ошибки PostgreSQL
  if (err.code) {
    switch (err.code) {
      case '23505': // unique_violation
        return res.status(409).json({
          success: false,
          message: 'Запись с такими данными уже существует',
        });
      case '23503': // foreign_key_violation
        return res.status(400).json({
          success: false,
          message: 'Нарушение ссылочной целостности',
        });
      case '23514': // check_violation
        return res.status(400).json({
          success: false,
          message: 'Данные не соответствуют ограничениям',
        });
      case 'P0001':
        return res.status(400).json({
          success: false,
          message: err.message || 'Операция отклонена',
        });
      case '22P02':
        return res.status(400).json({
          success: false,
          message: 'Некорректный идентификатор или формат данных',
        });
      default:
        break;
    }
  }

  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Внутренняя ошибка сервера';

  res.status(status).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;