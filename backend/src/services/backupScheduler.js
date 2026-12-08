const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const { buildCopy, FORMATS } = require('./dbCopy');

const backupDir = path.join(__dirname, '../../data/backups');

const parsePlan = (filePath) => {
  if (!filePath?.startsWith('plan:')) return null;
  const parts = filePath.slice(5).split('|');
  const format = FORMATS.includes(parts[2]) ? parts[2] : 'SQL';
  let noteStart = FORMATS.includes(parts[2]) ? 3 : 2;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(parts[noteStart] || '') ? parts[noteStart] : null;
  if (date) noteStart += 1;
  return {
    interval: parts[0] || 'Ежедневно',
    time: parts[1] || '03:00',
    format,
    date,
    note: parts.slice(noteStart).join('|'),
  };
};

const stampOf = (date) => {
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const isDue = (plan, parsed, now) => {
  const [hours, minutes] = String(parsed.time).split(':').map((part) => parseInt(part, 10));
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return false;
  const scheduled = new Date(now);
  scheduled.setHours(hours, minutes, 0, 0);
  if (now < scheduled) return false;
  if (parsed.date) return stampOf(now) === parsed.date;
  const created = new Date(plan.created_at);
  if (parsed.interval === 'Еженедельно' && now.getDay() !== created.getDay()) return false;
  if (parsed.interval === 'Ежемесячно' && now.getDate() !== created.getDate()) return false;
  return true;
};

const runDueBackups = async (now = new Date()) => {
  const plans = await db.query(
    `SELECT backup_id, period_days, file_path, created_at, created_by
     FROM backups
     WHERE backup_type = 'auto' AND status = 'pending' AND file_path LIKE 'plan:%'`
  );

  for (const plan of plans.rows) {
    const parsed = parsePlan(plan.file_path);
    if (!parsed || !isDue(plan, parsed, now)) continue;
    const fileName = `auto-${plan.backup_id}-${stampOf(now)}.${parsed.format.toLowerCase()}`;
    const existing = await db.query(
      `SELECT 1 FROM backups WHERE file_path = $1 AND status IN ('done', 'failed')`,
      [fileName]
    );
    if (existing.rows.length) continue;

    try {
      const file = await buildCopy(parsed.format);
      await fs.promises.mkdir(backupDir, { recursive: true });
      await fs.promises.writeFile(path.join(backupDir, fileName), file.buffer);
      await db.query(
        `INSERT INTO backups (backup_type, period_days, status, file_path, created_by)
         VALUES ('auto', $1, 'done', $2, $3)`,
        [plan.period_days, fileName, plan.created_by]
      );
      await db.query(
        `INSERT INTO data_transfers (direction, format, entity_name, file_path, status, created_by)
         VALUES ('export', $1, 'database', $2, 'done', $3)`,
        [parsed.format, fileName, plan.created_by]
      );

      const cutoff = new Date(now.getTime() - (plan.period_days || 14) * 24 * 60 * 60 * 1000);
      const oldFiles = await db.query(
        `SELECT backup_id, file_path, created_at
         FROM backups
         WHERE status = 'done' AND file_path LIKE $1`,
        [`auto-${plan.backup_id}-%`]
      );
      for (const row of oldFiles.rows) {
        if (new Date(row.created_at) >= cutoff) continue;
        await fs.promises.rm(path.join(backupDir, path.basename(row.file_path)), { force: true });
        await db.query(`DELETE FROM backups WHERE backup_id = $1`, [row.backup_id]);
      }
    } catch (error) {
      console.error('Не удалось собрать копию по расписанию', error.message);
      await db.query(
        `INSERT INTO backups (backup_type, period_days, status, file_path, created_by)
         VALUES ('auto', $1, 'failed', $2, $3)`,
        [plan.period_days, fileName, plan.created_by]
      ).catch(() => {});
    }
  }
};

const startBackupScheduler = () => {
  runDueBackups().catch((error) => {
    console.error('Планировщик копий', error.message);
  });
  setInterval(() => {
    runDueBackups().catch((error) => {
      console.error('Планировщик копий', error.message);
    });
  }, 60 * 1000);
};

module.exports = {
  parsePlan,
  runDueBackups,
  startBackupScheduler,
};
