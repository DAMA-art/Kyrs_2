/**
 * Простой скрипт применения миграций / создания таблиц
 * Запуск: node src/db/migrate.js
 *
 * Внимание: для курсового можно просто выполнить полный SQL-скрипт через psql.
 * Этот файл — для удобства, если захочешь запускать из Node.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const migrate = async () => {
  try {
    console.log('🚀 Запуск миграций...');

    // Путь к твоему полному SQL-скрипту
    // Положи файл schema.sql рядом или укажи правильный путь
    const schemaPath = path.join(__dirname, 'schema.sql');

    if (!fs.existsSync(schemaPath)) {
      console.log('⚠️  Файл schema.sql не найден.');
      console.log('   Создай файл backend/src/db/schema.sql и вставь туда полный SQL-скрипт создания таблиц.');
      console.log('   Или выполни SQL напрямую через psql.');
      process.exit(1);
    }

    const sql = fs.readFileSync(schemaPath, 'utf8');

    // Выполняем весь скрипт
    await db.query(sql);

    console.log('✅ Миграции успешно применены!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка при выполнении миграций:', error.message);
    process.exit(1);
  }
};

migrate();