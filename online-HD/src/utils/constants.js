export const ROLES = {
  ADMIN: 'admin',
  CONTENT_MANAGER: 'content_manager',
  BILLING: 'billing',
  MARKETER: 'marketer',
  VIEWER: 'viewer',
};

export const ROLE_LABELS = {
  admin: 'Администратор',
  content_manager: 'Контент-менеджер',
  billing: 'Биллинг-менеджер',
  marketer: 'Маркетолог',
  viewer: 'Зритель',
};

export const CONTENT_STATUS = {
  draft: 'Черновик',
  published: 'Опубликован',
  hidden: 'Скрыт',
  archived: 'Архив',
};

export const SUBSCRIPTION_STATUS = {
  active: 'Активна',
  expired: 'Истекла',
  cancelled: 'Отменена',
  trial: 'Пробный период',
};

export const PAYMENT_STATUS = {
  pending: 'Ожидает',
  success: 'Успешно',
  failed: 'Ошибка',
  refunded: 'Возврат',
};

export const DISCOUNT_TYPES = [
  { value: 'percent', label: 'Процент' },
  { value: 'fixed', label: 'Фиксированная сумма' },
];