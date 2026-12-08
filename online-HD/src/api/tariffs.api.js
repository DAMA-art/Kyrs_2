import api from './axios';

export const getTariffs = (params = {}) => api.get('/tariffs', { params });
export const createTariff = (data) => api.post('/tariffs', data);
export const updateTariff = (id, data) => api.put(`/tariffs/${id}`, data);
export const deleteTariff = (id) => api.delete(`/tariffs/${id}`);
