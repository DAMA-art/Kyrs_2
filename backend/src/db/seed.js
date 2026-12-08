/**
 * Обновляет пароль тестовых пользователей из online_cinema_page2.sql.
 * Сами строки справочников и каталога создаёт этот SQL-скрипт, не seed.
 * Пароль для входа: Cinema123
 * Запуск: node src/db/seed.js
 */
require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('../config/db');

const emails = [
  'i.sokolov@cinema.local',
  'm.orlova@cinema.local',
  'a.belova@cinema.local',
  'p.krylov@cinema.local',
  'e.morozova@cinema.local',
  'd.volkov@cinema.local',
  'o.kuznetsova@cinema.local',
  's.novikov@cinema.local',
  'a.petrova@cinema.local',
  'k.egorov@cinema.local',
];

const seed = async () => {
  try {
    const passwordHash = await bcrypt.hash('Cinema123', 10);
    const result = await db.query(
      `UPDATE users
       SET password_hash = $1
       WHERE email = ANY($2::text[])`,
      [passwordHash, emails]
    );

    console.log(`Пароль Cinema123 записан для ${result.rowCount} пользователей.`);
    if (result.rowCount === 0) {
      console.log('Пользователи не найдены. Сначала выполните online_cinema_page2.sql.');
    }
    process.exit(0);
  } catch (error) {
    console.error('Ошибка:', error.message);
    process.exit(1);
  }
};

seed();
