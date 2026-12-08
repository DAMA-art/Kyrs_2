import api from './axios';

export const getAuditLogs = (params = {}) => {
  return api.get('/audit', { params });
};

export const getAuditActivity = () => api.get('/audit/activity');

export const getAuditLogById = (id) => {
  return api.get(`/audit/${id}`);
};