export const STAFF_ROLES = ['admin', 'content_manager', 'billing', 'marketer'];

export function isStaff(roles = []) {
  return roles.some((role) => STAFF_ROLES.includes(role));
}

export function homeFor(roles = []) {
  if (roles.includes('admin')) return '/users';
  if (isStaff(roles)) return '/';
  if (roles.includes('viewer')) return '/watch';
  return '/login';
}

export const ROLE_LABEL = {
  admin: 'Администратор',
  content_manager: 'Контент-менеджер',
  billing: 'Биллинг-менеджер',
  marketer: 'Маркетолог',
  viewer: 'Зритель',
};

const WORK_ROLES = ['content_manager', 'billing', 'marketer'];

export const PAGE_ROLES = {
  '/': WORK_ROLES,
  '/content': WORK_ROLES,
  '/people': WORK_ROLES,
  '/collections': WORK_ROLES,
  '/reviews': WORK_ROLES,
  '/tariffs': WORK_ROLES,
  '/offers': WORK_ROLES,
  '/subscriptions': WORK_ROLES,
  '/payments': WORK_ROLES,
  '/promocodes': WORK_ROLES,
  '/campaigns': WORK_ROLES,
  '/audience': WORK_ROLES,
  '/statistics': WORK_ROLES,
  '/users': ['admin', ...WORK_ROLES],
  '/access': ['admin'],
  '/audit': ['admin', ...WORK_ROLES],
  '/copies': ['admin', ...WORK_ROLES],
  '/monitoring': ['admin'],
  '/encryption': ['admin'],
  '/protection': ['admin'],
};

export const PERMISSIONS = [
  { code: 'catalog', routes: ['/content', '/people', '/reviews'] },
  { code: 'collections', routes: ['/collections'] },
  { code: 'billing', routes: ['/tariffs', '/offers', '/subscriptions', '/payments'] },
  { code: 'marketing', routes: ['/promocodes', '/campaigns', '/audience'] },
  { code: 'statistics', routes: ['/statistics'] },
  { code: 'audit', routes: ['/audit'] },
  { code: 'backup', routes: ['/copies'] },
  { code: 'users', routes: ['/users'] },
];

export const DEFAULT_GRANTS = {
  content_manager: ['catalog', 'collections', 'statistics'],
  billing: ['billing', 'statistics'],
  marketer: ['collections', 'marketing', 'statistics'],
};

export function routesFor(roles = [], grants = DEFAULT_GRANTS) {
  const allowed = new Set(['/']);
  roles.forEach((role) => {
    (grants[role] || []).forEach((code) => {
      const permission = PERMISSIONS.find((item) => item.code === code);
      (permission?.routes || []).forEach((route) => allowed.add(route));
    });
  });
  return allowed;
}
