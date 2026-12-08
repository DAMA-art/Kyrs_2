import api from './axios';

export const getAccess = () => api.get('/security/access');
export const saveAccess = (data) => api.put('/security/access', data);
export const getMetrics = () => api.get('/security/monitoring');
export const captureMetrics = () => api.post('/security/monitoring');
export const getKeys = () => api.get('/security/keys');
export const createKey = (data) => api.post('/security/keys', data);
export const revokeKey = (id) => api.post(`/security/keys/${id}/revoke`);
export const getProtection = () => api.get('/security/protection');
export const saveProtection = (data) => api.post('/security/protection', data);
