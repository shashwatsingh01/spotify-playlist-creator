import axios from 'axios';

const API_BASE = `${import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:5001'}/api`;

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authApi = {
  loginUrl: `${API_BASE}/auth/login`,
  getMe: (userId) => api.get(`/auth/me/${userId}`),
  logout: (userId) => api.post(`/auth/logout/${userId}`),
};

export const playlistApi = {
  create: (data) => api.post('/playlist/create', data),
  getHistory: (userId) => api.get(`/playlist/history/${userId}`),
};

export default api;
