import api from './axios';

export const getContentList = (params = {}) => {
  return api.get('/content', { params });
};

export const getContentById = (id) => {
  return api.get(`/content/${id}`);
};

export const createContent = (data) => {
  return api.post('/content', data);
};

export const updateContent = (id, data) => {
  return api.put(`/content/${id}`, data);
};

export const deleteContent = (id) => {
  return api.delete(`/content/${id}`);
};

export const getDictionaries = () => {
  return api.get('/content/dictionaries');
};

export const addSeason = (contentId, data) => api.post(`/content/${contentId}/seasons`, data);
export const deleteSeason = (seasonId) => api.delete(`/content/seasons/${seasonId}`);
export const addEpisode = (seasonId, data) => api.post(`/content/seasons/${seasonId}/episodes`, data);
export const deleteEpisode = (episodeId) => api.delete(`/content/episodes/${episodeId}`);
export const addMedia = (contentId, data) => api.post(`/content/${contentId}/media`, data);
export const deleteMedia = (assetId) => api.delete(`/content/media/${assetId}`);
export const addContentPerson = (contentId, data) => api.post(`/content/${contentId}/people`, data);
export const removeContentPerson = (contentId, personId, roleType) =>
  api.delete(`/content/${contentId}/people/${personId}/${encodeURIComponent(roleType)}`);