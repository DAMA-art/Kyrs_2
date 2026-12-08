const db = require('../config/db');

const ENTITIES = {
  payments: { column: 'paid_at', title: 'Платежи' },
  subscriptions: {
    title: 'Закрытые периоды биллинга',
    sql: `SELECT s.*
          FROM subscriptions s
          JOIN sub_statuses ss ON ss.status_id = s.status_id
          WHERE ss.status_code IN ('expired', 'cancelled')
            AND s.end_date >= $1::date
          ORDER BY s.subscription_id`,
  },
  view_history: { column: 'viewed_at', title: 'История просмотров' },
  reviews: { column: 'created_at', title: 'Отзывы' },
  audit_log: { column: 'created_at', title: 'Журнал аудита' },
  content: {
    title: 'Архивный контент',
    sql: `SELECT c.*
          FROM content c
          JOIN content_statuses cs ON cs.status_id = c.status_id
          WHERE cs.status_code = 'archived'
            AND (
              c.release_year IS NULL
              OR c.release_year >= EXTRACT(YEAR FROM $1::date)::int
            )
          ORDER BY c.content_id`,
  },
};

const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`;

const csvCell = (value) => {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date
    ? value.toISOString()
    : (typeof value === 'object' ? JSON.stringify(value) : String(value));
  return `"${text.replace(/"/g, '""')}"`;
};

const SCHEDULES = {
  daily: 'Ежедневно',
  weekly: 'Еженедельно',
  monthly: 'Ежемесячно',
};

const CONDITIONS = {
  storage: 'за срок хранения',
  year: 'за последний год',
  half: 'за 6 месяцев',
  month: 'за 30 дней',
};

const FORMATS = ['JSON', 'CSV', 'SQL', 'TXT'];

const stamp = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const conditionDays = (condition, retentionDays) => {
  if (condition === 'year') return 365;
  if (condition === 'half') return 182;
  if (condition === 'month') return 30;
  return retentionDays;
};

const parseRule = (filePath) => {
  if (!String(filePath || '').startsWith('rule:')) return null;
  const [retention, schedule, condition, format] = String(filePath).slice(5).split('|');
  const retentionDays = Number(retention);
  if (!SCHEDULES[schedule] || !CONDITIONS[condition] || !FORMATS.includes(format)) return null;
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) return null;
  return { retentionDays, schedule, condition, format };
};

const sqlLiteral = (value) => {
  if (value === null || value === undefined) return 'NULL';
  if (value instanceof Date) return `'${value.toISOString().replace(/'/g, "''")}'`;
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'object') return `'${JSON.stringify(value).replace(/'/g, "''")}'`;
  return `'${String(value).replace(/'/g, "''")}'`;
};

const loadRows = async (entity, cutoff) => {
  const spec = ENTITIES[entity];
  const columns = await db.query(
    `SELECT column_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1
     ORDER BY ordinal_position`,
    [entity]
  );
  const names = columns.rows.map((row) => row.column_name);
  const rows = spec.sql
    ? await db.query(spec.sql, [cutoff])
    : await db.query(
      `SELECT * FROM ${quoteIdent(entity)}
       WHERE ${quoteIdent(spec.column)}::date >= $1::date
       ORDER BY 1`,
      [cutoff]
    );
  return { names, rows: rows.rows };
};

const renderFile = (format, entity, names, rows) => {
  if (format === 'JSON') {
    const data = rows.map((row) => {
      const item = {};
      names.forEach((name) => {
        item[name] = row[name] instanceof Date ? row[name].toISOString() : row[name];
      });
      return item;
    });
    return { body: JSON.stringify(data, null, 2), type: 'application/json; charset=utf-8' };
  }
  if (format === 'SQL') {
    const header = names.map(quoteIdent).join(', ');
    const lines = rows.map((row) => (
      `INSERT INTO ${quoteIdent(entity)} (${header}) VALUES (${names.map((name) => sqlLiteral(row[name])).join(', ')});`
    ));
    return { body: lines.join('\n'), type: 'text/plain; charset=utf-8' };
  }
  if (format === 'TXT') {
    const lines = [names.join('\t')];
    rows.forEach((row) => {
      lines.push(names.map((name) => {
        const value = row[name];
        if (value === null || value === undefined) return '';
        return String(value instanceof Date ? value.toISOString() : value).replace(/\t/g, ' ');
      }).join('\t'));
    });
    return { body: lines.join('\n'), type: 'text/plain; charset=utf-8' };
  }
  const lines = [names.join(',')];
  rows.forEach((row) => {
    lines.push(names.map((name) => csvCell(row[name])).join(','));
  });
  return { body: `\uFEFF${lines.join('\n')}`, type: 'text/csv; charset=utf-8' };
};

const getArchives = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         a.archive_id,
         a.entity_name,
         a.period_from,
         a.period_to,
         a.file_path,
         a.archived_at,
         u.email,
         u.last_name,
         u.first_name
       FROM archives a
       JOIN users u ON u.user_id = a.archived_by
       WHERE a.file_path LIKE 'rule:%'
       ORDER BY a.archive_id
       LIMIT 100`
    );
    const data = result.rows.flatMap((row) => {
      const rule = parseRule(row.file_path);
      return rule ? [{ ...row, ...rule }] : [];
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const saveRule = async (req, res, next) => {
  const entity = String(req.body.entityName || '');
  const schedule = String(req.body.schedule || '');
  const condition = String(req.body.condition || '');
  const format = String(req.body.format || '').toUpperCase();
  const retentionDays = Number(req.body.retentionDays);

  if (!ENTITIES[entity]) {
    return res.status(400).json({ success: false, message: 'Выберите категорию' });
  }
  if (!SCHEDULES[schedule] || !CONDITIONS[condition] || !FORMATS.includes(format)) {
    return res.status(400).json({ success: false, message: 'Проверьте периодичность, условие и формат' });
  }
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
    return res.status(400).json({ success: false, message: 'Срок хранения — от 1 до 3650 дней' });
  }

  const days = conditionDays(condition, retentionDays);
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - days);

  try {
    const result = await db.query(
      `INSERT INTO archives (entity_name, period_from, period_to, file_path, archived_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING archive_id`,
      [entity, stamp(start), stamp(end), `rule:${retentionDays}|${schedule}|${condition}|${format}`, req.user.id]
    );
    res.status(201).json({ success: true, data: { archiveId: result.rows[0].archive_id } });
  } catch (error) {
    next(error);
  }
};

const downloadRule = async (req, res, next) => {
  const format = String(req.query.format || '').toUpperCase();
  if (!FORMATS.includes(format)) {
    return res.status(400).json({ success: false, message: 'Выберите формат JSON, CSV, SQL или TXT' });
  }

  try {
    const found = await db.query(
      `SELECT archive_id, entity_name, file_path
       FROM archives
       WHERE archive_id = $1`,
      [req.params.id]
    );
    const row = found.rows[0];
    const rule = row && parseRule(row.file_path);
    if (!rule || !ENTITIES[row.entity_name]) {
      return res.status(404).json({ success: false, message: 'Правило не найдено' });
    }

    const end = new Date();
    const cutoff = new Date();
    cutoff.setDate(end.getDate() - conditionDays(rule.condition, rule.retentionDays));
    const { names, rows } = await loadRows(row.entity_name, stamp(cutoff));
    const file = renderFile(format, row.entity_name, names, rows);
    const fileName = `archive_${row.entity_name}_${stamp(end)}.${format.toLowerCase()}`;
    res.setHeader('Content-Type', file.type);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(Buffer.from(file.body, 'utf8'));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  ENTITIES,
  getArchives,
  saveRule,
  downloadRule,
};
