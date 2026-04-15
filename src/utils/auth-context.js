import { createContext, useContext } from 'react';

export const AuthContext = createContext({
  user: null,
  ready: false,
  login: async () => null,
  logout: () => {},
  refreshUser: async () => null,
});

export const useAuth = () => useContext(AuthContext);
