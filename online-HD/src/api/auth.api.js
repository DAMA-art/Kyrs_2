import api from './axios';

export const login = (data) => {
  return api.post('/auth/login', data);
};

export const register = (data) => {
  return api.post('/auth/register', data);
};

export const getMe = () => {
  return api.get('/auth/me');
};