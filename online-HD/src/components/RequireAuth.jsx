import { Navigate, Outlet } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { homeFor } from '../roles';

export function GuestOnly() {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  if (token) return <Navigate to={homeFor(user?.roles)} replace />;
  return <Outlet />;
}

export default function RequireAuth({ roles }) {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  if (!token) return <Navigate to="/login" replace />;
  const userRoles = user?.roles || [];
  if (roles && !userRoles.some((role) => roles.includes(role))) {
    return <Navigate to={homeFor(userRoles)} replace />;
  }
  return <Outlet />;
}
