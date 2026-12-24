import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);
const LOGIN_HISTORY_KEY = 'zfa:has-logged-in-before';
export const useAuth = () => useContext(AuthContext);

function readCachedUser() {
  try { return JSON.parse(localStorage.getItem('zfa_user') || 'null'); }
  catch { return null; }
}

function clearSession() {
  localStorage.removeItem('zfa_token');
  localStorage.removeItem('zfa_user');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readCachedUser);
  const [ready, setReady] = useState(false);

  const save = useCallback(payload => {
    const source = payload.user || payload;
    if (payload.token) localStorage.setItem('zfa_token', payload.token);
    else if (source.token) localStorage.setItem('zfa_token', source.token);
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
    localStorage.setItem('zfa_user', JSON.stringify(safe));
    setUser(safe);
    return safe;
  }, []);

  const logout = useCallback(async () => {
    try { if (localStorage.getItem('zfa_token')) await api('/logout', { method: 'POST' }); }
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

    // Keep this tab's React auth state in sync with changes made by other tabs.
    const syncAcrossTabs = event => {
      if (event.key !== 'zfa_token' && event.key !== 'zfa_user' && event.key !== null) return;
      const token = localStorage.getItem('zfa_token');
      const cachedUser = readCachedUser();
      if (token && cachedUser?.id) {
        setUser(cachedUser);
        setReady(true);
      } else {
        setUser(null);
      }
    };
    window.addEventListener('storage', syncAcrossTabs);

    async function restoreSession() {
      const token = localStorage.getItem('zfa_token');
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
          localStorage.setItem('zfa_user', JSON.stringify(refreshed));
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
      window.removeEventListener('storage', syncAcrossTabs);
    };
  }, []);

  const value = useMemo(() => ({ user, ready, save, logout, setUser }), [user, ready, save, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
