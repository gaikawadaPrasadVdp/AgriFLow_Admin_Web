'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import authService from '../services/authService';
import apiClient, { clearLegacyAuthStorage, getCsrfToken } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';
import i18n from '../lib/i18n';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore HttpOnly cookie session on mount via /users/me
  useEffect(() => {
    clearLegacyAuthStorage();
    const restoreSession = async () => {
      if (typeof document !== 'undefined' && !getCsrfToken()) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      try {
        const freshUser = await authService.getCurrentUser();
        if (freshUser) {
          setUser(freshUser);
          setProfile(freshUser);
          const pref = freshUser.preferred_language;
          if (pref === 'en' || pref === 'te' || pref === 'hi') {
            if (typeof window !== 'undefined') {
              localStorage.setItem('agriflow_lang', pref);
              document.documentElement.lang = pref;
            }
            if (i18n?.language !== pref && typeof i18n?.changeLanguage === 'function') {
              i18n.changeLanguage(pref);
            }
          }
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

    const handleSessionExpired = () => {
      setUser(null);
      setProfile(null);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('agriflow:session-expired', handleSessionExpired);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('agriflow:session-expired', handleSessionExpired);
      }
    };
  }, []);

  // Persist language changes to backend /users/me when authenticated
  useEffect(() => {
    if (!user || typeof i18n?.on !== 'function') return;
    const handleLangChanged = (lng) => {
      if (typeof window !== 'undefined') {
        document.documentElement.lang = lng;
        localStorage.setItem('agriflow_lang', lng);
      }
      if ((lng === 'en' || lng === 'te' || lng === 'hi') && user.preferred_language !== lng) {
        apiClient
          .patch(API_ENDPOINTS.USERS.ME, { preferred_language: lng })
          .then(() => {
            setUser((prev) => (prev ? { ...prev, preferred_language: lng } : prev));
            setProfile((prev) => (prev ? { ...prev, preferred_language: lng } : prev));
          })
          .catch(() => {
            // Non-blocking: localStorage already updated
          });
      }
    };
    i18n.on('languageChanged', handleLangChanged);
    return () => {
      i18n.off('languageChanged', handleLangChanged);
    };
  }, [user]);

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
