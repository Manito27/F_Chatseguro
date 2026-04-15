import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import Login from '../Pages/Login/Login.jsx';
import { useAuth } from './auth-context';

const AuthGate = ({ children }) => (
  <div
    style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: 24,
      background: 'linear-gradient(135deg, #f8fbff 0%, #eef2ff 35%, #ecfeff 100%)',
      color: '#475569',
    }}
  >
    {children}
  </div>
);

export const PublicRoute = () => {
  const { user, ready } = useAuth();

  if (!ready) {
    return <AuthGate>Carregando sessao...</AuthGate>;
  }

  return user ? <Navigate to="/app/conversas" replace /> : <Login />;
};

export const ProtectedRoute = () => {
  const { user, ready } = useAuth();

  if (!ready) {
    return <AuthGate>Validando acesso com o backend...</AuthGate>;
  }

  return user ? <Outlet /> : <Navigate to="/" replace />;
};
