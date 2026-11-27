'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import authService from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = sessionStorage.getItem('agro_user') || localStorage.getItem('agro_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [profile, setProfile] = useState(() => user);
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = typeof window !== 'undefined' ? (sessionStorage.getItem('agro_token') || localStorage.getItem('agro_token')) : null;
        if (token) {
          const currentUserStr = sessionStorage.getItem('agro_user') || localStorage.getItem('agro_user');
          if (currentUserStr) {
            const parsedUser = JSON.parse(currentUserStr);
            setUser(parsedUser);
            setProfile(parsedUser);
          }

          // Fetch fresh user profile from FastAPI /api/v1/users/me
          const freshUser = await authService.getCurrentUser();
          if (freshUser) {
            setUser(freshUser);
            setProfile(freshUser);
          } else if (!localStorage.getItem('agro_token') && !sessionStorage.getItem('agro_token')) {
            setUser(null);
            setProfile(null);
          }
        } else {
          sessionStorage.removeItem('agro_token');
          sessionStorage.removeItem('agro_user');
          localStorage.removeItem('agro_token');
          localStorage.removeItem('agro_user');
          setUser(null);
          setProfile(null);
        }
      } catch (err) {
        console.error('Failed to restore session:', err);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (identifier, password, remember = false) => {
    setLoading(true);
    try {
      const data = await authService.login(identifier, password, remember);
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
