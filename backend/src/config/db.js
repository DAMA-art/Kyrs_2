const { Pool } = require('pg');
const { AsyncLocalStorage } = require('async_hooks');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'online_cinema',
  user: process.env.DB_USER || 'dasha',
  password: process.env.DB_PASSWORD || '1111',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

const requestContext = new AsyncLocalStorage();

pool.on('connect', () => {
  console.log('✅ Connected to PostgreSQL');
});

pool.on('error', (err) => {
  console.error('❌ Unexpected error on idle client', err);
  process.exit(-1);
});

const query = async (text, params) => {
  const store = requestContext.getStore();
  if (!store?.userId) {
    return pool.query(text, params);
  }

  const client = await pool.connect();
  try {
    await client.query(`SELECT set_config('app.current_user_id', $1, false)`, [
      String(store.userId),
    ]);
    return await client.query(text, params);
  } finally {
    try {
      await client.query(`SELECT set_config('app.current_user_id', '', false)`);
    } catch (error) {
      console.error('Не удалось сбросить app.current_user_id', error.message);
    }
    client.release();
  }
};

/**
 * Помечает текущий запрос: каждый SQL внутри fn уходит
 * со своим соединением и с app.current_user_id для аудита.
 */
const runWithUser = (userId, fn) => requestContext.run({ userId }, fn);

module.exports = {
  query,
  pool,
  runWithUser,
};
