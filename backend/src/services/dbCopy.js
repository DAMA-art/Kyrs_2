const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const db = require('../config/db');

const FORMATS = ['PDF', 'SQL', 'CSV'];

const NUMERIC_TYPES = new Set([
  'integer',
  'bigint',
  'smallint',
  'numeric',
  'decimal',
  'real',
  'double precision',
]);

const browserPath = () => {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((file) => fs.existsSync(file));
};

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`;

const formatDate = (value) => {
  const pad = (part) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
};

const sqlLiteral = (value, dataType) => {
  if (value === null || value === undefined) return 'NULL';
  if (NUMERIC_TYPES.has(dataType)) return String(value);
  if (dataType === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (dataType === 'date' && value instanceof Date) {
    const pad = (part) => String(part).padStart(2, '0');
    return `'${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}'`;
  }
  if (value instanceof Date) return `'${formatDate(value)}'`;
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `'${text.replace(/'/g, "''")}'`;
};

const csvCell = (value) => {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date
    ? formatDate(value)
    : (typeof value === 'object' ? JSON.stringify(value) : String(value));
  return `"${text.replace(/"/g, '""')}"`;
};

const orderedTables = async () => {
  const tables = await db.query(
    `SELECT c.relname AS table_name
     FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r'
     ORDER BY c.relname`
  );
  const names = tables.rows.map((row) => row.table_name);
  const edges = await db.query(
    `SELECT child.relname AS child, parent.relname AS parent
     FROM pg_constraint con
     JOIN pg_class child ON child.oid = con.conrelid
     JOIN pg_class parent ON parent.oid = con.confrelid
     JOIN pg_namespace ns ON ns.oid = child.relnamespace
     WHERE con.contype = 'f' AND ns.nspname = 'public'`
  );

  const dependencies = new Map(names.map((name) => [name, new Set()]));
  edges.rows.forEach((edge) => {
    if (edge.child !== edge.parent && dependencies.has(edge.child) && dependencies.has(edge.parent)) {
      dependencies.get(edge.child).add(edge.parent);
    }
  });

  const remaining = new Set(names);
  const ordered = [];
  let ready = names.filter((name) => dependencies.get(name).size === 0);
  while (ready.length) {
    const name = ready.shift();
    if (!remaining.has(name)) continue;
    remaining.delete(name);
    ordered.push(name);
    dependencies.forEach((parents, table) => {
      if (parents.delete(name) && parents.size === 0 && remaining.has(table)) {
        ready.push(table);
      }
    });
  }
  remaining.forEach((name) => ordered.push(name));
  return ordered;
};

const readTable = async (table) => {
  const columnsResult = await db.query(
    `SELECT column_name, data_type
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1
     ORDER BY ordinal_position`,
    [table]
  );
  const columns = columnsResult.rows;
  const selectList = columns.map((column) => quoteIdent(column.column_name)).join(', ');
  const rows = await db.query(`SELECT ${selectList} FROM ${quoteIdent(table)}`);
  return { columns, rows: rows.rows };
};

const buildSql = async () => {
  const tables = await orderedTables();
  const lines = [
    '-- Резервная копия базы online_cinema',
    `-- Создана: ${formatDate(new Date())}`,
    '-- Формат: SQL',
    'BEGIN;',
    '',
  ];

  for (const table of tables) {
    const { columns, rows } = await readTable(table);
    lines.push(`-- ${table}`);
    if (rows.length === 0) {
      lines.push(`-- таблица пуста`);
      lines.push('');
      continue;
    }
    const columnList = columns.map((column) => quoteIdent(column.column_name)).join(', ');
    const values = rows.map((row) => `(${columns.map((column) => sqlLiteral(row[column.column_name], column.data_type)).join(', ')})`);
    lines.push(`INSERT INTO ${quoteIdent(table)} (${columnList}) VALUES`);
    lines.push(`${values.join(',\n')};`);
    lines.push('');
  }

  const sequences = await db.query(
    `SELECT c.relname AS table_name, a.attname AS column_name
     FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
     WHERE n.nspname = 'public'
       AND c.relkind = 'r'
       AND pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) IS NOT NULL
     ORDER BY c.relname, a.attname`
  );
  sequences.rows.forEach((sequence) => {
    const table = quoteIdent(sequence.table_name);
    const column = quoteIdent(sequence.column_name);
    lines.push(
      `SELECT setval(pg_get_serial_sequence('public.${sequence.table_name}', '${sequence.column_name}'), COALESCE((SELECT MAX(${column}) FROM ${table}), 1), true);`
    );
  });
  lines.push('COMMIT;', '');
  return Buffer.from(lines.join('\n'), 'utf8');
};

const buildCsv = async () => {
  const tables = await orderedTables();
  const lines = [
    `# Резервная копия базы online_cinema`,
    `# Создана: ${formatDate(new Date())}`,
    `# Формат: CSV`,
  ];

  for (const table of tables) {
    const { columns, rows } = await readTable(table);
    lines.push('');
    lines.push(`# table: ${table}`);
    lines.push(columns.map((column) => csvCell(column.column_name)).join(','));
    rows.forEach((row) => {
      lines.push(columns.map((column) => csvCell(row[column.column_name])).join(','));
    });
  }
  lines.push('');
  return Buffer.concat([Buffer.from('\uFEFF', 'utf8'), Buffer.from(lines.join('\n'), 'utf8')]);
};

const cellText = (value) => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return formatDate(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const buildPdf = async () => {
  const browser = browserPath();
  if (!browser) {
    const error = new Error('Не найден браузер, чтобы собрать PDF-копию');
    error.status = 500;
    throw error;
  }

  const tables = await orderedTables();
  const parts = [
    '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Резервная копия базы online_cinema</title><style>',
    '@page { size: A4 landscape; margin: 10mm; }',
    'body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }',
    'h1 { font-size: 18px; margin: 0 0 6px; } h2 { font-size: 14px; margin: 16px 0 6px; }',
    'table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }',
    'th, td { border: 1px solid #ccc; padding: 3px 4px; vertical-align: top; word-break: break-word; }',
    'th { background: #f3f3f3; }',
    '</style></head><body>',
    '<h1>Резервная копия базы online_cinema</h1>',
    `<p>Создана: ${escapeHtml(formatDate(new Date()))}<br>Формат: PDF</p>`,
  ];

  for (const table of tables) {
    const { columns, rows } = await readTable(table);
    parts.push(`<h2>${escapeHtml(table)} (${rows.length})</h2>`);
    if (rows.length === 0) {
      parts.push('<p>Таблица пуста</p>');
      continue;
    }
    parts.push('<table><thead><tr>');
    columns.forEach((column) => parts.push(`<th>${escapeHtml(column.column_name)}</th>`));
    parts.push('</tr></thead><tbody>');
    rows.forEach((row) => {
      parts.push('<tr>');
      columns.forEach((column) => {
        parts.push(`<td>${escapeHtml(cellText(row[column.column_name]))}</td>`);
      });
      parts.push('</tr>');
    });
    parts.push('</tbody></table>');
  }
  parts.push('</body></html>');

  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'cinema-copy-'));
  const htmlPath = path.join(dir, 'copy.html');
  const pdfPath = path.join(dir, 'copy.pdf');
  await fs.promises.writeFile(htmlPath, parts.join(''), 'utf8');

  await new Promise((resolve, reject) => {
    const child = spawn(browser, [
      '--headless',
      '--disable-gpu',
      '--no-pdf-header-footer',
      `--print-to-pdf=${pdfPath}`,
      htmlPath,
    ], { stdio: 'ignore' });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Сборка PDF заняла слишком много времени'));
    }, 60000);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error('Не удалось собрать PDF-копию'));
    });
  });

  const buffer = await fs.promises.readFile(pdfPath);
  await fs.promises.rm(dir, { recursive: true, force: true });
  return buffer;
};

const buildCopy = async (format) => {
  if (format === 'SQL') {
    return { buffer: await buildSql(), mime: 'application/sql; charset=utf-8' };
  }
  if (format === 'CSV') {
    return { buffer: await buildCsv(), mime: 'text/csv; charset=utf-8' };
  }
  if (format === 'PDF') {
    return { buffer: await buildPdf(), mime: 'application/pdf' };
  }
  const error = new Error('Формат копии: PDF, SQL или CSV');
  error.status = 400;
  throw error;
};

module.exports = {
  FORMATS,
  buildCopy,
};
