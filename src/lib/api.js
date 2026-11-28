import axios from 'axios';
import { setAdminSession } from './adminSession';

const rawBaseUrl = process.env.NEXT_PUBLIC_BACKEND_URL || '';
const normalizedBaseUrl = (() => {
  if (!rawBaseUrl) return '';
  const trimmed = rawBaseUrl.replace(/\/+$/, '');
  if (trimmed.endsWith('/api')) return trimmed;
  return `${trimmed}/api`;
})();

const api = axios.create({
  baseURL: normalizedBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

const isBackendRequest = (config) => {
  const base = new URL(config.baseURL || '/', window.location.origin);
  return new URL(config.url, base).origin === base.origin;
};

api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined' && isBackendRequest(config)) {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (!error.config.url?.startsWith('/auth/')) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          setAdminSession(false);
          window.location.href = '/auth/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  getCurrentUser: () => api.get('/auth/me'),
  login: (email, password) => api.post('/auth/login', { email, password }),
  startSignup: (email) => api.post('/auth/register/start', { email }),
  finishSignup: (details) => api.post('/auth/register/finish', details),
  startReset: (email) => api.post('/auth/password/start', { email }),
  finishReset: (details) => api.post('/auth/password/finish', details),
};

export const usersAPI = {
  list: () => api.get('/users'),
  add: (person) => api.post('/users', person),
  importRoster: (text, role, dryRun) => api.post('/users/import', { text, role, dryRun }),
  update: (ids, changes) => api.patch('/users', { ids, ...changes }),
};

export const resumeAPI = {
  upload: (formData) => api.post('/resumes', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  }),
  search: (params, config) => api.get('/resumes/search', { params, ...config }),
  getById: (id) => api.get(`/resumes/${id}`),
  create: (resumeData, file) => {
    const formData = new FormData();

    if (resumeData) {
      Object.keys(resumeData).forEach(key => {
        if (resumeData[key]) {
          formData.append(key, resumeData[key]);
        }
      });
    }

    formData.append('file', file);

    return api.post('/resumes', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  update: (id, resumeData) =>
    api.put(`/resumes/${id}`, resumeData),
  delete: (id) =>
    api.delete(`/resumes/${id}`),
  deleteAll: () =>
    api.delete('/resumes/all/delete'),
  backfillContacts: () =>
    api.post('/resumes/backfill/contacts'),
  setOwner: (id, userId) => api.put(`/resumes/${id}/owner`, { userId }),
};

export const profileAPI = {
  get: () => api.get('/profile'),
  update: (details) => api.put('/profile', details),
  uploadResume: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/profile/resume', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  deleteResume: () => api.delete('/profile/resume'),
};

export const alumniAPI = {
  list: (params, config) => api.get('/alumni', { params, ...config }),
  get: (id) => api.get(`/alumni/${id}`),
  create: (alum) => api.post('/alumni', alum),
  update: (id, alum) => api.put(`/alumni/${id}`, alum),
  archive: (id) => api.post(`/alumni/${id}/archive`),
  restore: (id) => api.post(`/alumni/${id}/restore`),
  history: (id) => api.get(`/alumni/${id}/history`),
  exportCsv: () => api.get('/alumni/export', { responseType: 'blob' }),
  links: () => api.get('/alumni/links'),
  createLink: (label, days) => api.post('/alumni/links', { label, days }),
  revokeLink: (id) => api.post(`/alumni/links/${id}/revoke`),
  rejectLinkPending: (id) => api.post(`/alumni/links/${id}/reject-pending`),
  rounds: () => api.get('/alumni/rounds'),
  createRound: (label, days) => api.post('/alumni/rounds', { label, days }),
  closeRound: (id) => api.post(`/alumni/rounds/${id}/close`),
  submissions: (status) => api.get('/alumni/submissions', { params: { status } }),
  approve: (id, alumId, fields) => api.post(`/alumni/submissions/${id}/approve`, { alumId, fields }),
  reject: (id) => api.post(`/alumni/submissions/${id}/reject`),
  verifyQueue: (scope) => api.get('/alumni/verify', { params: { scope } }),
  claimToVerify: (count) => api.post('/alumni/verify/claim', { count }),
  releaseVerify: (ids) => api.post('/alumni/verify/release', ids ? { ids } : {}),
  verify: (id, updatedAt, changes) => api.post(`/alumni/${id}/verify`, { updatedAt, changes }),
};

export const publicAPI = {
  checkLink: (token) => api.post('/public/alumni-update/check', { token }),
  submitUpdate: (token, update) => api.post('/public/alumni-update', { ...update, token }),
};

export const experienceAPI = {
  create: (data) => api.post('/experiences', data),
  getMyExperiences: () => api.get('/experiences'),
  getAllExperiences: () => api.get('/experiences/all'),
  update: (id, data) => api.put(`/experiences/${id}`, data),
  delete: (id) => api.delete(`/experiences/${id}`),
  toggleBookmark: (id) => api.post(`/experiences/${id}/bookmark`),
};

export default api; 