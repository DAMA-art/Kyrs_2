import api from './axios';

export const getUsers = (params = {}) => {
  return api.get('/users', { params });
};

export const getUserById = (id) => {
  return api.get(`/users/${id}`);
};

export const createUser = (data) => {
  return api.post('/users', data);
};

export const updateUser = (id, data) => {
  return api.put(`/users/${id}`, data);
};

export const deleteUser = (id) => {
  return api.delete(`/users/${id}`);
};

export const assignRole = (userId, roleId) => {
  return api.post(`/users/${userId}/roles`, { roleId });
};

export const removeRole = (userId, roleId) => {
  return api.delete(`/users/${userId}/roles/${roleId}`);
};

export const getRoles = () => {
  return api.get('/users/roles');
};