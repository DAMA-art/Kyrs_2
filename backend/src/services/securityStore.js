const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '../../data/security-store.json');

const PERMISSIONS = [
  { code: 'catalog', name: 'Ведение каталога' },
  { code: 'collections', name: 'Подборки' },
  { code: 'billing', name: 'Тарифы, подписки и платежи' },
  { code: 'marketing', name: 'Промокоды и кампании' },
  { code: 'statistics', name: 'Статистика просмотров' },
  { code: 'audit', name: 'Просмотр журнала аудита' },
  { code: 'backup', name: 'Резервное копирование и восстановление' },
  { code: 'users', name: 'Управление пользователями и ролями' },
];

const STAFF_ROLES = ['content_manager', 'billing', 'marketer'];

const defaultState = () => ({
  grants: {
    content_manager: ['catalog', 'collections', 'statistics'],
    billing: ['billing', 'statistics'],
    marketer: ['collections', 'marketing', 'statistics'],
  },
  keys: [
    {
      id: 'key-bcrypt',
      algorithm: 'bcrypt',
      policy: 'admin',
      status: 'active',
      createdAt: '2026-11-09T14:58:00.000Z',
    },
  ],
  protection: [
    {
      id: 'viewer-data',
      object: 'Данные зрителя',
      storage: 'Хранение не дольше срока, необходимого для оказания услуг',
      protection: 'Шифрование и разграничение доступа',
    },
    {
      id: 'payments',
      object: 'Платёжные данные',
      storage: 'Хранить в защищённом контуре',
      protection: 'Аудит доступа и резервное копирование',
    },
  ],
  metrics: [],
});

const read = () => {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    const base = defaultState();
    return {
      grants: { ...base.grants, ...(parsed.grants || {}) },
      keys: Array.isArray(parsed.keys) && parsed.keys.length ? parsed.keys : base.keys,
      protection: Array.isArray(parsed.protection) && parsed.protection.length ? parsed.protection : base.protection,
      metrics: Array.isArray(parsed.metrics) ? parsed.metrics : [],
    };
  } catch {
    const state = defaultState();
    write(state);
    return state;
  }
};

const write = (state) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(state, null, 2));
};

const codesForRoles = (roles = []) => {
  const state = read();
  const codes = new Set();
  roles.forEach((role) => {
    (state.grants[role] || []).forEach((code) => codes.add(code));
  });
  return [...codes];
};

module.exports = {
  PERMISSIONS,
  STAFF_ROLES,
  read,
  write,
  codesForRoles,
};
