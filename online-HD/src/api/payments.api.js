import api from './axios';

export const getPayments = (params = {}) => {
  return api.get('/payments', { params });
};

export const getPaymentDictionaries = () => api.get('/payments/dictionaries');

export const getPaymentById = (id) => {
  return api.get(`/payments/${id}`);
};

export const createPayment = (data) => {
  return api.post('/payments', data);
};

export const updatePaymentStatus = (id, statusId) => {
  return api.put(`/payments/${id}/status`, { statusId });
};