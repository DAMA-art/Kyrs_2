import api from './axios';

export const getPeople = (params = {}) => api.get('/people', { params });
export const createPerson = (data) => api.post('/people', data);
export const updatePerson = (id, data) => api.put(`/people/${id}`, data);
export const deletePerson = (id) => api.delete(`/people/${id}`);
