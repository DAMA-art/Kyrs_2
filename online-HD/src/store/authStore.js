import { create } from 'zustand';
import api from '../api/axios';
import { authStorage } from '../authStorage';
import { clearGrants } from '../access';

const readUser = () => {
  try {
    return JSON.parse(authStorage.get('user') || 'null');
  } catch {
    return null;
  }
};

const useAuthStore = create((set) => ({
  user: readUser(),
  token: authStorage.get('token') || null,
  sessionId: authStorage.get('sessionId') || null,

  setAuth: (user, token, sessionId) => {
    authStorage.set('user', JSON.stringify(user));
    authStorage.set('token', token);
    if (sessionId) authStorage.set('sessionId', sessionId);
    set({ user, token, sessionId: sessionId || authStorage.get('sessionId') });
  },

  updateUser: (patch) => set((state) => {
    const user = { ...(state.user || {}), ...patch };
    authStorage.set('user', JSON.stringify(user));
    return { user };
  }),

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Локальный выход выполняется даже если сервер уже не видит сессию.
    }
    authStorage.clear();
    clearGrants();
    set({ user: null, token: null, sessionId: null });
  },

  isAuthenticated: () => !!authStorage.get('token'),

  hasRole: (roles = []) => {
    const user = readUser();
    if (!user?.roles) return false;
    const list = Array.isArray(roles) ? roles : [roles];
    return user.roles.some((role) => list.includes(role));
  },
}));

export default useAuthStore;
