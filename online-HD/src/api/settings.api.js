import api from './axios';

export const getDatabaseCopies = () => api.get('/settings/copies');

export const createDatabaseCopy = (format) => api.post(
  '/settings/copies',
  { format },
  { responseType: 'blob' }
);

export const getBackups = () => api.get('/settings/backups');

export const planBackup = (data) => api.post('/settings/backups', data);

export const importDatabase = (data) => api.post('/settings/imports', data);
