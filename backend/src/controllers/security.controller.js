const crypto = require('crypto');
const db = require('../config/db');
const store = require('../services/securityStore');

const allowedCodes = new Set(store.PERMISSIONS.map((item) => item.code));

const getAccess = async (req, res, next) => {
  try {
    const roles = await db.query(
      `SELECT role_code, role_name
       FROM roles
       WHERE role_code = ANY($1::varchar[])
       ORDER BY role_id`,
      [store.STAFF_ROLES]
    );
    const state = store.read();
    res.json({
      success: true,
      data: {
        permissions: store.PERMISSIONS,
        roles: roles.rows,
        grants: state.grants,
      },
    });
  } catch (error) {
    next(error);
  }
};

const saveAccess = async (req, res, next) => {
  try {
    const role = String(req.body.role || '');
    if (!store.STAFF_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: 'Права этой роли не меняются' });
    }
    const codes = [...new Set((req.body.codes || []).map(String))]
      .filter((code) => allowedCodes.has(code));
    const state = store.read();
    state.grants[role] = codes;
    store.write(state);
    res.json({ success: true, message: 'Права сохранены', data: state.grants });
  } catch (error) {
    next(error);
  }
};

const listMetrics = async (req, res, next) => {
  try {
    const state = store.read();
    res.json({ success: true, data: state.metrics });
  } catch (error) {
    next(error);
  }
};

const captureMetrics = async (req, res, next) => {
  try {
    const stats = await db.query(
      `SELECT
         numbackends,
         xact_commit,
         blks_read,
         blks_hit,
         tup_inserted,
         tup_updated,
         tup_deleted
       FROM pg_stat_database
       WHERE datname = current_database()`
    );
    const limits = await db.query(`SHOW max_connections`);
    const row = stats.rows[0] || {};
    const reads = Number(row.blks_read) || 0;
    const hits = Number(row.blks_hit) || 0;
    const writes = (Number(row.tup_inserted) || 0) + (Number(row.tup_updated) || 0) + (Number(row.tup_deleted) || 0);
    const commits = Number(row.xact_commit) || 0;
    const maxConnections = Number(limits.rows[0]?.max_connections) || 100;
    const sample = {
      id: Date.now(),
      takenAt: new Date().toISOString(),
      readSpeed: Math.round(((reads / Math.max(reads + hits, 1)) * 1000)) / 10,
      writeSpeed: Math.round(((writes / Math.max(writes + commits, 1)) * 1000)) / 10,
      load: Math.round((Number(row.numbackends || 0) / maxConnections) * 100) / 100,
      availability: 'Работает',
    };
    const state = store.read();
    state.metrics = [sample, ...state.metrics].slice(0, 30);
    store.write(state);
    res.json({ success: true, data: state.metrics });
  } catch (error) {
    next(error);
  }
};

const listKeys = async (req, res, next) => {
  try {
    const state = store.read();
    res.json({ success: true, data: state.keys });
  } catch (error) {
    next(error);
  }
};

const createKey = async (req, res, next) => {
  try {
    const algorithm = ['bcrypt', 'AES-256'].includes(req.body.algorithm) ? req.body.algorithm : 'AES-256';
    const policy = req.body.policy === 'staff' ? 'staff' : 'admin';
    const state = store.read();
    state.keys = [
      {
        id: `key-${crypto.randomBytes(4).toString('hex')}`,
        algorithm,
        policy,
        status: 'active',
        createdAt: new Date().toISOString(),
        createdBy: req.user.id,
      },
      ...state.keys,
    ];
    store.write(state);
    res.status(201).json({ success: true, message: 'Ключ создан', data: state.keys });
  } catch (error) {
    next(error);
  }
};

const revokeKey = async (req, res, next) => {
  try {
    const state = store.read();
    const key = state.keys.find((item) => item.id === req.params.id);
    if (!key) {
      return res.status(404).json({ success: false, message: 'Ключ не найден' });
    }
    key.status = 'revoked';
    store.write(state);
    res.json({ success: true, message: 'Ключ отозван', data: state.keys });
  } catch (error) {
    next(error);
  }
};

const listProtection = async (req, res, next) => {
  try {
    const state = store.read();
    res.json({ success: true, data: state.protection });
  } catch (error) {
    next(error);
  }
};

const saveProtection = async (req, res, next) => {
  try {
    const object = String(req.body.object || '').trim();
    const storage = String(req.body.storage || '').trim();
    const protection = String(req.body.protection || '').trim();
    if (!object || !storage || !protection) {
      return res.status(400).json({ success: false, message: 'Заполните объект, хранение и защиту' });
    }
    const state = store.read();
    const row = {
      id: `rule-${crypto.randomBytes(3).toString('hex')}`,
      object: object.slice(0, 120),
      storage: storage.slice(0, 240),
      protection: protection.slice(0, 240),
    };
    state.protection = [row, ...state.protection];
    store.write(state);
    res.status(201).json({ success: true, message: 'Требование сохранено', data: state.protection });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAccess,
  saveAccess,
  listMetrics,
  captureMetrics,
  listKeys,
  createKey,
  revokeKey,
  listProtection,
  saveProtection,
};
