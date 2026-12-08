const db = require('../config/db');

const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`;

const splitSql = (text) => {
  const statements = [];
  let current = '';
  let inString = false;
  const source = String(text || '').replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inString && char === "'" && source[index + 1] === "'") {
      current += "''";
      index += 1;
      continue;
    }
    if (char === "'") inString = !inString;
    if (char === ';' && !inString) {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = '';
      continue;
    }
    current += char;
  }
  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
};

const parseCsvLine = (line) => {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (inQuotes && char === '"' && line[index + 1] === '"') {
      current += '"';
      index += 1;
      continue;
    }
    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (char === ',' && !inQuotes) {
      cells.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  cells.push(current);
  return cells;
};

const tableNames = async (client) => {
  const result = await client.query(
    `SELECT c.relname AS table_name
     FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r'`
  );
  return new Set(result.rows.map((row) => row.table_name));
};

const withoutComments = (statement) => statement
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n')
  .trim();

const applySql = async (client, text) => {
  const tables = await tableNames(client);
  const statements = splitSql(text).map(withoutComments).filter(Boolean);
  let inserted = 0;
  for (const statement of statements) {
    if (/^(BEGIN|COMMIT)$/i.test(statement)) continue;
    const insert = statement.match(/^INSERT\s+INTO\s+"([a-z_][a-z0-9_]*)"/i);
    if (insert) {
      if (!tables.has(insert[1])) {
        const error = new Error(`В копии неизвестная таблица: ${insert[1]}`);
        error.status = 400;
        throw error;
      }
      const sql = /ON\s+CONFLICT/i.test(statement)
        ? statement
        : `${statement} ON CONFLICT DO NOTHING`;
      const result = await client.query(sql);
      inserted += result.rowCount || 0;
      continue;
    }
    if (/^SELECT\s+setval\s*\(/i.test(statement)) {
      await client.query(statement);
      continue;
    }
    const error = new Error('Импорт SQL принимает только копию этой базы: добавление строк и обновление счётчиков');
    error.status = 400;
    throw error;
  }
  return inserted;
};

const applyCsv = async (client, text) => {
  const tables = await tableNames(client);
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  let table = null;
  let columns = [];
  let inserted = 0;

  const insertRow = async (values) => {
    if (!table || !columns.length) return;
    const params = columns.map((_, index) => `$${index + 1}`);
    const result = await client.query(
      `INSERT INTO ${quoteIdent(table)} (${columns.map(quoteIdent).join(', ')})
       VALUES (${params.join(', ')})
       ON CONFLICT DO NOTHING`,
      values
    );
    inserted += result.rowCount || 0;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('# Резервная') || line.startsWith('# Создана') || line.startsWith('# Формат')) {
      continue;
    }
    const marker = line.match(/^#\s*table:\s*([a-z_][a-z0-9_]*)$/i);
    if (marker) {
      if (!tables.has(marker[1])) {
        const error = new Error(`В копии неизвестная таблица: ${marker[1]}`);
        error.status = 400;
        throw error;
      }
      table = marker[1];
      columns = [];
      continue;
    }
    if (line.startsWith('#')) continue;
    if (!table) continue;
    const cells = parseCsvLine(line).map((cell) => (cell === '' ? null : cell));
    if (!columns.length) {
      columns = cells.map((cell) => String(cell || '')).filter((name) => /^[a-z_][a-z0-9_]*$/i.test(name));
      if (columns.length !== cells.length) {
        const error = new Error(`В таблице ${table} некорректные названия столбцов`);
        error.status = 400;
        throw error;
      }
      continue;
    }
    if (cells.length !== columns.length) {
      const error = new Error(`В таблице ${table} строка не совпадает с заголовком`);
      error.status = 400;
      throw error;
    }
    await insertRow(cells);
  }
  return inserted;
};

const importCopy = async ({ format, text, userId }) => {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [String(userId)]);
    const inserted = format === 'SQL'
      ? await applySql(client, text)
      : await applyCsv(client, text);
    await client.query('COMMIT');
    return inserted;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Не удалось откатить импорт', rollbackError.message);
    }
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  importCopy,
};
