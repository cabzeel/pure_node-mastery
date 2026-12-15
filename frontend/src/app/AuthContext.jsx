import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('zfa_user') || 'null'); }
    catch { return null; }
  });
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
    sessionStorage.setItem('zfa_user', JSON.stringify(safe));
    setUser(safe);
    return safe;
  }, []);

  const logout = useCallback(async () => {
    try { if (sessionStorage.getItem('zfa_token')) await api('/logout', { method: 'POST' }); }
    catch { /* Local sign-out still clears an invalid or unreachable session. */ }
    sessionStorage.removeItem('zfa_token');
    sessionStorage.removeItem('zfa_user');
    setUser(null);
  }, []);

  useEffect(() => {
    const expired = () => {
      sessionStorage.removeItem('zfa_token');
      sessionStorage.removeItem('zfa_user');
      setUser(null);
    };
    window.addEventListener('zfa:session-expired', expired);
    setReady(true);
    return () => window.removeEventListener('zfa:session-expired', expired);
  }, []);

  useEffect(() => {
    if (!user?.id || !sessionStorage.getItem('zfa_token')) return;
    let live = true;
    api(`/users/${user.id}`).then(response => {
      if (!live || !response.user) return;
      const refreshed = { ...user, ...response.user, id: String(response.user.id || user.id), imageUrl: response.user.imageUrl || user.imageUrl || '' };
      sessionStorage.setItem('zfa_user', JSON.stringify(refreshed));
      setUser(refreshed);
    }).catch(() => {});
    return () => { live = false; };
  }, [user?.id]);

  const value = useMemo(() => ({ user, ready, save, logout, setUser }), [user, ready, save, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
