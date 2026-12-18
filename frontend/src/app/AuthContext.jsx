import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);
const LOGIN_HISTORY_KEY = 'zfa:has-logged-in-before';
export const useAuth = () => useContext(AuthContext);

function readCachedUser() {
  try { return JSON.parse(sessionStorage.getItem('zfa_user') || 'null'); }
  catch { return null; }
}

function clearSession() {
  sessionStorage.removeItem('zfa_token');
  sessionStorage.removeItem('zfa_user');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readCachedUser);
  const [ready, setReady] = useState(false);

  const save = useCallback(payload => {
    const source = payload.user || payload;
    if (payload.token) sessionStorage.setItem('zfa_token', payload.token);
    else if (source.token) sessionStorage.setItem('zfa_token', source.token);
    const safe = {
      id: String(source.id || source._id || ''),
      name: source.name || 'Athlete',
      email: source.email || '',
      imageUrl: source.imageUrl || source.picMetaData?.filepath || '',
      bio: source.bio || '',
      heightCm: source.heightCm || 0,
      weightKg: source.weightKg || 0,
      goal: source.goal || '',
      fitnessLevel: source.fitnessLevel || source.level || ''
    };
    localStorage.setItem(LOGIN_HISTORY_KEY, '1');
    sessionStorage.setItem('zfa_user', JSON.stringify(safe));
    setUser(safe);
    return safe;
  }, []);

  const logout = useCallback(async () => {
    try { if (sessionStorage.getItem('zfa_token')) await api('/logout', { method: 'POST' }); }
    catch { /* Local sign-out still clears an invalid or unreachable session. */ }
    clearSession();
    setUser(null);
  }, []);

  useEffect(() => {
    let live = true;
    const expired = () => {
      clearSession();
      setUser(null);
      setReady(true);
    };
    window.addEventListener('zfa:session-expired', expired);

    async function restoreSession() {
      const token = sessionStorage.getItem('zfa_token');
      const cachedUser = readCachedUser();

      // A cached account or token is evidence of a previous sign-in on this device.
      if (token || cachedUser?.id) localStorage.setItem(LOGIN_HISTORY_KEY, '1');

      if (!token || !cachedUser?.id) {
        if (token || cachedUser) clearSession();
        if (live) {
          setUser(null);
          setReady(true);
        }
        return;
      }

      try {
        const response = await api(`/users/${cachedUser.id}`);
        if (!live) return;
        if (response.user) {
          const refreshed = {
            ...cachedUser,
            ...response.user,
            id: String(response.user.id || response.user._id || cachedUser.id),
            imageUrl: response.user.imageUrl || cachedUser.imageUrl || ''
          };
          sessionStorage.setItem('zfa_user', JSON.stringify(refreshed));
          setUser(refreshed);
        } else {
          clearSession();
          setUser(null);
        }
      } catch (error) {
        if (!live) return;
        if (error.status === 401 || error.status === 404) {
          clearSession();
          setUser(null);
        } else {
          // A temporary network/server failure must not erase a possibly valid session.
          setUser(cachedUser);
        }
      } finally {
        if (live) setReady(true);
      }
    }

    restoreSession();
    return () => {
      live = false;
      window.removeEventListener('zfa:session-expired', expired);
    };
  }, []);

  const value = useMemo(() => ({ user, ready, save, logout, setUser }), [user, ready, save, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
