import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './auth-context';
export function RequireAuth() {
  const { session, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p role="status">Carregando…</p>;
  return session ? (
    <Outlet />
  ) : (
    <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  );
}
