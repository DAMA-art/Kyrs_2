import api from './axios';

export const getSubscriptions = (params = {}) => {
  return api.get('/subscriptions', { params });
};

export const getSubscriptionDictionaries = () => api.get('/subscriptions/dictionaries');

export const getSubscriptionById = (id) => {
  return api.get(`/subscriptions/${id}`);
};

export const createSubscription = (data) => {
  return api.post('/subscriptions', data);
};

export const cancelSubscription = (id) => {
  return api.put(`/subscriptions/${id}/cancel`);
};

export const getUserSubscriptions = (userId) => {
  return api.get(`/subscriptions/user/${userId}`);
};