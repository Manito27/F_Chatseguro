import React, { useEffect, useState } from 'react';
import { authStorage, profileApi } from './api';
import { AuthContext } from './auth-context';

const normalizeUser = payload => payload?.user || payload || null;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refreshUser = async ({ silent = false } = {}) => {
    try {
      const res = await profileApi.me();
      const nextUser = normalizeUser(res);
      setUser(nextUser);
      return nextUser;
    } catch (err) {
      if (!silent && err?.status !== 401 && err?.status !== 403) {
        console.error('Falha ao sincronizar sessão com o backend:', err);
      }
      if (err?.status === 401 || err?.status === 403) {
        authStorage.clear();
      }
      setUser(null);
      return null;
    }
  };

  const login = async fallbackUser => {
    if (fallbackUser) {
      setUser(fallbackUser);
    }
    return refreshUser({ silent: true });
  };

  const logout = () => {
    authStorage.clear();
    setUser(null);
  };

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const res = await profileApi.me();
        if (!mounted) return;
        setUser(normalizeUser(res));
      } catch (err) {
        if (!mounted) return;
        if (err?.status === 401 || err?.status === 403) {
          authStorage.clear();
        }
        setUser(null);
      } finally {
        if (mounted) setReady(true);
      }
    };

    bootstrap();

    return () => {
      mounted = false;
    };
  }, []);

  return <AuthContext.Provider value={{ user, ready, login, logout, refreshUser }}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
