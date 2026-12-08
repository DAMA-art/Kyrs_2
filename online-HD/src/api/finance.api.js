import api from './axios';

export const getRefunds = () => api.get('/finance/refunds');
export const createRefund = (data) => api.post('/finance/refunds', data);
export const updateRefund = (id, status) => api.put(`/finance/refunds/${id}`, { status });

export const getDisputes = () => api.get('/finance/disputes');
export const createDispute = (data) => api.post('/finance/disputes', data);
export const updateDispute = (id, status) => api.put(`/finance/disputes/${id}`, { status });

export const getDebts = () => api.get('/finance/debts');
