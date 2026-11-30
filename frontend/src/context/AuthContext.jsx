import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { api } from '../services/api.js';

const KEY = 'spark.staff';
const AuthContext = createContext(null);

const load = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(load);

  const login = useCallback(async (username, password) => {
    const session = await api.staffLogin(username, password);
    sessionStorage.setItem(KEY, JSON.stringify(session));
    setAdmin(session);
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setAdmin(null);
  }, []);

  const value = useMemo(() => ({ admin, login, logout }), [admin, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
