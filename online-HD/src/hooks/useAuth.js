import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';

const useAuth = () => {
  const navigate = useNavigate();
  const { user, token, setAuth, logout, isAuthenticated, hasRole } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return {
    user,
    token,
    setAuth,
    logout: handleLogout,
    isAuthenticated: isAuthenticated(),
    hasRole,
  };
};

export default useAuth;