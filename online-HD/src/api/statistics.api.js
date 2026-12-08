import api from './axios';

export const getOverview = () => {
  return api.get('/statistics/overview');
};

export const getContentStats = () => {
  return api.get('/statistics/content');
};

export const getSubscriptionStats = () => {
  return api.get('/statistics/subscriptions');
};

export const getRevenueStats = (params = {}) => {
  return api.get('/statistics/revenue', { params });
};

export const getFinanceReport = () => api.get('/statistics/finance');

export const getAudience = () => api.get('/statistics/audience');