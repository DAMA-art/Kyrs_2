import api from './axios';

export const getPromocodes = (params = {}) => {
  return api.get('/promocodes', { params });
};

export const getPromocodeById = (id) => {
  return api.get(`/promocodes/${id}`);
};

export const createPromocode = (data) => {
  return api.post('/promocodes', data);
};

export const updatePromocode = (id, data) => {
  return api.put(`/promocodes/${id}`, data);
};

export const deletePromocode = (id) => {
  return api.delete(`/promocodes/${id}`);
};

export const checkPromocode = (code) => {
  return api.post('/promocodes/check', { code });
};