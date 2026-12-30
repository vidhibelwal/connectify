import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { AUTH_EXPIRED, errorMessage } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState('');

  const reload = useCallback(async () => {
    setBootError('');
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.data.user);
    } catch (error) {
      if (error.response?.status === 401) setUser(null);
      else setBootError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    const expired = () => {
      setUser(null);
      toast.error('Your session has ended. Please sign in again.', { id: 'session' });
    };
    window.addEventListener(AUTH_EXPIRED, expired);
    return () => window.removeEventListener(AUTH_EXPIRED, expired);
  }, []);

  /** Confirms the session is still valid, for example after the server drops the socket. */
  const checkSession = useCallback(async () => {
    try {
      await api.get('/auth/me');
      return true;
    } catch (error) {
      if (error.response?.status === 401) window.dispatchEvent(new Event(AUTH_EXPIRED));
      return false;
    }
  }, []);

  const login = useCallback(async (values) => {
    const { data } = await api.post('/auth/login', values);
    setUser(data.data.user);
  }, []);

  const register = useCallback(async (formData) => {
    const { data } = await api.post('/auth/register', formData);
    setUser(data.data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
      setUser(null);
      toast.success('Signed out');
    } catch (error) {
      if (error.response?.status !== 401) toast.error(errorMessage(error));
    }
  }, []);

  const value = useMemo(
    () => ({ user, setUser, loading, bootError, reload, checkSession, login, register, logout }),
    [user, loading, bootError, reload, checkSession, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
