'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import authService from '../services/authService';
import { clearLegacyAuthStorage } from '../lib/api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore HttpOnly cookie session on mount via /users/me
  useEffect(() => {
    clearLegacyAuthStorage();
    const restoreSession = async () => {
      try {
        const freshUser = await authService.getCurrentUser();
        if (freshUser) {
          setUser(freshUser);
          setProfile(freshUser);
        } else {
          setUser(null);
          setProfile(null);
        }
      } catch {
        setUser(null);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (identifier, password) => {
    setLoading(true);
    try {
      const data = await authService.login(identifier, password);
      setUser(data.user);
      setProfile(data.profile);
      return data;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setProfile(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, logout, setUser, setProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export default AuthContext;
