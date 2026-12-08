import api from './axios';

export const getCampaigns = (params = {}) => api.get('/campaigns', { params });
export const createCampaign = (data) => api.post('/campaigns', data);
export const updateCampaign = (id, data) => api.put(`/campaigns/${id}`, data);
export const deleteCampaign = (id) => api.delete(`/campaigns/${id}`);
export const getCampaignResults = (id) => api.get(`/campaigns/${id}/results`);
export const addCampaignResult = (id, data) => api.post(`/campaigns/${id}/results`, data);
