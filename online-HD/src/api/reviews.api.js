import api from './axios';

export const getReviews = (params = {}) => api.get('/reviews', { params });
export const setReviewApproval = (id, isApproved) =>
  api.put(`/reviews/${id}/approval`, { isApproved });
export const deleteReview = (id) => api.delete(`/reviews/${id}`);
