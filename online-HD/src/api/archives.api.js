import api from './axios';

export const getArchives = () => api.get('/archives');

export const saveArchiveRule = (payload) => api.post('/archives/rules', payload);

export const downloadArchive = (id, format) => api.get(`/archives/${id}/download`, {
  params: { format },
  responseType: 'blob',
});
