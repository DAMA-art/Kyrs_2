const KEYS = ['token', 'user', 'sessionId'];

if (!sessionStorage.getItem('token') && localStorage.getItem('token')) {
  sessionStorage.setItem('token', localStorage.getItem('token'));
  const user = localStorage.getItem('user');
  if (user) sessionStorage.setItem('user', user);
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

export const authStorage = {
  get(key) {
    return sessionStorage.getItem(key);
  },
  set(key, value) {
    sessionStorage.setItem(key, value);
  },
  clear() {
    KEYS.forEach((key) => sessionStorage.removeItem(key));
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};
