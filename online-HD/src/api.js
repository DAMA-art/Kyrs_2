import axios from 'axios';
import { authStorage } from './authStorage';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = authStorage.get('token');
  const sessionId = authStorage.get('sessionId');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (sessionId) config.headers['X-Session-Id'] = sessionId;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const path = window.location.pathname;
    if (error.response?.status === 401 && path !== '/login' && path !== '/register') {
      authStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export const errorText = (error, fallback) => error.response?.data?.message || fallback;

export const login = (data) => api.post('/auth/login', data);
export const register = (data) => api.post('/auth/register', data);
export const getMe = () => api.get('/auth/me');
export const updateMe = (data) => api.put('/auth/me', data);

export const getContent = (params) => api.get('/content', { params });
export const getRecommendations = () => api.get('/content/recommendations');
export const getWatchHistory = () => api.get('/views');
export const getContinue = (contentId, episodeId) => api.get('/views/continue', {
  params: { contentId, episodeId: episodeId || undefined },
});
export const saveProgress = (data) => api.post('/views', data);
export const getContentById = (id) => api.get(`/content/${id}`);
export const getDictionaries = () => api.get('/content/dictionaries');
export const createContent = (data) => api.post('/content', data);

export const getPeople = (params) => api.get('/people', { params });
export const createPerson = (data) => api.post('/people', data);

export const getReviews = (params) => api.get('/reviews', { params });
export const getContentReviews = (contentId) => api.get(`/reviews/content/${contentId}`);
export const saveReview = (data) => api.post('/reviews', data);
export const getFavorites = () => api.get('/favorites');
export const getFavoriteStatus = (contentId) => api.get(`/favorites/${contentId}`);
export const addFavorite = (contentId) => api.post(`/favorites/${contentId}`);
export const removeFavorite = (contentId) => api.delete(`/favorites/${contentId}`);
export const setReviewApproval = (id, isApproved) => api.put(`/reviews/${id}/approval`, { isApproved });

export const getCollections = (params) => api.get('/collections', { params });

export const getTariffs = () => api.get('/tariffs');
export const getMySubscriptions = () => api.get('/subscriptions/mine');
export const checkoutSubscription = (data) => api.post('/subscriptions/checkout', data);
export const cancelMySubscription = (id) => api.put(`/subscriptions/${id}/cancel`);
export const getPaymentMethods = () => api.get('/payments/methods');
export const getActiveOffers = () => api.get('/promotions/active');
export const checkPromocode = (code) => api.post('/promocodes/check', { code });
export const getSubscriptions = (params) => api.get('/subscriptions', { params });
export const getSubscriptionDictionaries = () => api.get('/subscriptions/dictionaries');
export const createSubscription = (data) => api.post('/subscriptions', data);

export const getPayments = (params) => api.get('/payments', { params });
export const getMyPayments = () => api.get('/payments/mine');
export const getUsers = (params) => api.get('/users', { params });

export const getCampaigns = () => api.get('/campaigns');
export const createCampaign = (data) => api.post('/campaigns', data);
export const getPromocodes = (params) => api.get('/promocodes', { params });
export const createPromocode = (data) => api.post('/promocodes', data);

export const getOverview = () => api.get('/statistics/overview');
export const getAudit = (params) => api.get('/audit', { params });

export default api;
