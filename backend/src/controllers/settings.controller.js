const db = require('../config/db');
const { FORMATS, buildCopy } = require('../services/dbCopy');
const { importCopy } = require('../services/dbImport');

const getCopies = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         t.transfer_id,
         t.format,
         t.status,
         t.file_path,
         t.created_at,
         u.email
       FROM data_transfers t
       JOIN users u ON u.user_id = t.created_by
       WHERE t.direction = 'export' AND t.entity_name = 'database'
       ORDER BY t.transfer_id
       LIMIT 50`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const createCopy = async (req, res, next) => {
  const format = String(req.body.format || '').toUpperCase();
  if (!FORMATS.includes(format)) {
    return res.status(400).json({
      success: false,
      message: 'Формат копии: PDF, SQL или CSV',
    });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `online_cinema_${stamp}.${format.toLowerCase()}`;

  try {
    const file = await buildCopy(format);
    await db.query(
      `INSERT INTO data_transfers (direction, format, entity_name, file_path, status, created_by)
       VALUES ('export', $1, 'database', $2, 'done', $3)`,
      [format, fileName, req.user.id]
    );
    await db.query(
      `INSERT INTO backups (backup_type, status, file_path, created_by)
       VALUES ('manual', 'done', $1, $2)`,
      [fileName, req.user.id]
    );

    res.setHeader('Content-Type', file.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(file.buffer);
  } catch (error) {
    try {
      await db.query(
        `INSERT INTO data_transfers (direction, format, entity_name, status, created_by)
         VALUES ('export', $1, 'database', 'failed', $2)`,
        [format, req.user.id]
      );
    } catch (logError) {
      console.error('Не удалось записать неудачную копию', logError.message);
    }
    next(error);
  }
};

const listBackups = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         b.backup_id,
         b.backup_type,
         b.period_days,
         b.status,
         b.file_path,
         b.created_at,
         u.email,
         u.first_name,
         u.last_name
       FROM backups b
       JOIN users u ON u.user_id = b.created_by
       ORDER BY b.backup_id DESC
       LIMIT 50`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

const planBackup = async (req, res, next) => {
  try {
    const periodDays = Math.min(Math.max(parseInt(req.body.periodDays, 10) || 14, 1), 3650);
    const interval = String(req.body.interval || 'Ежедневно').slice(0, 40);
    const time = String(req.body.time || '03:00').slice(0, 8);
    const format = FORMATS.includes(String(req.body.format || '').toUpperCase())
      ? String(req.body.format).toUpperCase()
      : 'SQL';
    const note = String(req.body.note || '').slice(0, 200);
    const planDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.planDate || '')) ? req.body.planDate : '';
    const filePath = planDate
      ? `plan:${interval}|${time}|${format}|${planDate}|${note}`
      : `plan:${interval}|${time}|${format}|${note}`;
    await db.query(
      `INSERT INTO backups (backup_type, period_days, status, file_path, created_by)
       VALUES ('auto', $1, 'pending', $2, $3)`,
      [periodDays, filePath, req.user.id]
    );
    res.status(201).json({ success: true, message: 'Копия запланирована' });
  } catch (error) {
    next(error);
  }
};

const importDatabase = async (req, res, next) => {
  const format = String(req.body.format || '').toUpperCase();
  const fileName = String(req.body.fileName || `import.${format.toLowerCase()}`).slice(0, 200);
  if (!FORMATS.includes(format)) {
    return res.status(400).json({ success: false, message: 'Формат импорта: PDF, SQL или CSV' });
  }

  try {
    if (format === 'PDF') {
      await db.query(
        `INSERT INTO data_transfers (direction, format, entity_name, file_path, status, created_by)
         VALUES ('import', 'PDF', 'document', $1, 'done', $2)`,
        [fileName, req.user.id]
      );
      return res.json({
        success: true,
        message: 'PDF принят как документ. Строки из PDF в таблицы не загружаются, для загрузки данных нужен SQL или CSV',
        data: { inserted: 0 },
      });
    }

    const text = String(req.body.text || '');
    if (!text.trim()) {
      return res.status(400).json({ success: false, message: 'Файл пустой' });
    }
    const inserted = await importCopy({ format, text, userId: req.user.id });
    await db.query(
      `INSERT INTO data_transfers (direction, format, entity_name, file_path, status, created_by)
       VALUES ('import', $1, 'database', $2, 'done', $3)`,
      [format, fileName, req.user.id]
    );
    res.json({
      success: true,
      message: `Импорт завершён. Добавлено строк: ${inserted}. Совпавшие записи пропущены`,
      data: { inserted },
    });
  } catch (error) {
    try {
      await db.query(
        `INSERT INTO data_transfers (direction, format, entity_name, file_path, status, created_by)
         VALUES ('import', $1, 'database', $2, 'failed', $3)`,
        [format, fileName, req.user.id]
      );
    } catch (logError) {
      console.error('Не удалось записать неудачный импорт', logError.message);
    }
    next(error);
  }
};

module.exports = {
  getCopies,
  createCopy,
  listBackups,
  planBackup,
  importDatabase,
};
