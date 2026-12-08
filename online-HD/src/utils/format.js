import dayjs from 'dayjs';

export const formatDate = (value, format = 'DD.MM.YYYY') => {
  if (!value) return '—';
  return dayjs(value).format(format);
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  return dayjs(value).format('DD.MM.YYYY HH:mm');
};

export const formatMoney = (value, currency = '₽') => {
  if (value === null || value === undefined) return '—';
  return `${Number(value).toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
};

export const formatPercent = (value) => {
  if (value === null || value === undefined) return '—';
  return `${value}%`;
};