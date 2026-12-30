import axios from 'axios';

const api = axios.create({ baseURL: '/api', withCredentials: true, timeout: 15000 });

export const AUTH_EXPIRED = 'connectify:auth-expired';

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !['/auth/login', '/auth/me'].includes(url)) {
      window.dispatchEvent(new Event(AUTH_EXPIRED));
    }
    return Promise.reject(error);
  },
);

export function errorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response) return 'The server is not responding correctly. Please try again.';
  return 'Cannot reach the server. Check your connection and try again.';
}

export default api;
