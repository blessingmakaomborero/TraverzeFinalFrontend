import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { BACKEND_URL } from '../customHooks/helper';

const AuthContext = createContext(null);

const JWT_KEY  = 'trv_jwt';
const USER_KEY = 'trv_user';

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
  });
  const [jwt,  setJwt]        = useState(() => localStorage.getItem(JWT_KEY) || null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  /* persist */
  useEffect(() => {
    if (jwt && user) {
      localStorage.setItem(JWT_KEY,  jwt);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(JWT_KEY);
      localStorage.removeItem(USER_KEY);
    }
  }, [jwt, user]);

  /* ── login with email + password ── */
  const login = useCallback(async (email, password) => {
    setLoading(true); setError(null);
    try {
      const res  = await fetch(`${BACKEND_URL}/api/auth/local`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ identifier: email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Invalid credentials');
      setJwt(data.jwt);
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      setError(err.message);
      return { ok: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, []);

  /* ── store session returned by booking wizard ── */
  const loginFromBooking = useCallback((jwtToken, userData) => {
    setJwt(jwtToken);
    setUser(userData);
  }, []);

  /* ── change password ── */
  const changePassword = useCallback(async (currentPassword, password, passwordConfirmation) => {
    if (!jwt) return { ok: false, error: 'Not logged in' };
    try {
      const res  = await fetch(`${BACKEND_URL}/api/auth/change-password`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body:    JSON.stringify({ currentPassword, password, passwordConfirmation }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Password change failed');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, [jwt]);

  /* ── logout ── */
  const logout = useCallback(() => {
    setJwt(null); setUser(null); setError(null);
  }, []);

  /* ── authenticated fetch helper ── */
  const authFetch = useCallback(async (url, options = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
      },
    });
    if (res.status === 401) { logout(); }
    return res;
  }, [jwt, logout]);

  return (
    <AuthContext.Provider value={{ user, jwt, loading, error, login, logout, loginFromBooking, changePassword, authFetch, isLoggedIn: !!jwt }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
