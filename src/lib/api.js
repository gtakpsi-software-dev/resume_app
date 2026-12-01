import axios from 'axios';
import { setAdminSession } from './adminSession';

const rawBaseUrl = process.env.NEXT_PUBLIC_BACKEND_URL || '';
const normalizedBaseUrl = (() => {
  if (!rawBaseUrl) return '';
  const trimmed = rawBaseUrl.replace(/\/+$/, '');
  if (trimmed.endsWith('/api')) return trimmed;
  return `${trimmed}/api`;
})();

export const apiUrl = (path) => (path ? `${normalizedBaseUrl || '/api'}${path}` : null);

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
  logout: (token) => api.post('/auth/logout', null, { headers: { Authorization: `Bearer ${token}` } }),
  startSignup: (email) => api.post('/auth/register/start', { email }),
  finishSignup: (details) => api.post('/auth/register/finish', details),
  startReset: (email) => api.post('/auth/password/start', { email }),
  finishReset: (details) => api.post('/auth/password/finish', details),
};

const pdfForm = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return formData;
};

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

export const usersAPI = {
  list: () => api.get('/users'),
  add: (person) => api.post('/users', person),
  importRoster: (text, role, dryRun) => api.post('/users/import', { text, role, dryRun }),
  update: (ids, changes) => api.patch('/users', { ids, ...changes }),
  uploadResume: (id, file) => api.post(`/users/${id}/resume`, pdfForm(file), multipart),
  deleteResume: (id) => api.delete(`/users/${id}/resume`),
  removePhoto: (id) => api.delete(`/users/${id}/photo`),
  crossoverPreview: () => api.get('/users/crossover'),
  crossOver: (ids) => api.post('/users/crossover', { ids }),
  graduatePreview: () => api.get('/users/graduate'),
  graduate: (ids, emailLinks, advanceStanding) => api.post('/users/graduate', { ids, emailLinks, advanceStanding }),
  importDirectory: (text, dryRun, restore = []) => api.post('/users/directory/import', { text, dryRun, restore }),
  directory: (id) => api.get(`/users/${id}/directory`),
  updateDirectory: (id, values, unlock) => api.patch(`/users/${id}/directory`, { values, unlock }),
  semesterCheck: () => api.get('/users/semester-check'),
  corrections: (view) => api.get('/users/corrections', { params: { view } }),
  approveCorrection: (id, value, clear = false) => api.post(`/users/corrections/${id}/approve`, { value, clear }),
  rejectCorrection: (id, reason) => api.post(`/users/corrections/${id}/reject`, { reason }),
  markCorrectionCopied: (id) => api.post(`/users/corrections/${id}/copied`),
};

export const membersAPI = {
  get: (id) => api.get(`/members/${id}`),
};

export const resumeAPI = {
  search: (params, config) => api.get('/resumes/search', { params, ...config }),
  getById: (id) => api.get(`/resumes/${id}`),
  update: (id, resumeData) => api.put(`/resumes/${id}`, resumeData),
  delete: (id) => api.delete(`/resumes/${id}`),
  setOwner: (id, userId) => api.put(`/resumes/${id}/owner`, { userId }),
};

export const profileAPI = {
  get: () => api.get('/profile'),
  update: (details) => api.put('/profile', details),
  uploadResume: (file) => api.post('/profile/resume', pdfForm(file), multipart),
  deleteResume: () => api.delete('/profile/resume'),
  uploadPhoto: (blob) => {
    const formData = new FormData();
    formData.append('photo', blob, 'photo.jpg');
    return api.put('/profile/photo', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  removePhoto: () => api.delete('/profile/photo'),
  setOneOnOnes: (open) => api.put('/profile/one-on-ones', { open }),
  corrections: () => api.get('/profile/corrections'),
  reportCorrection: (correction) => api.post('/profile/corrections', correction),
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
  stats: () => api.get('/public/stats'),
  checkLink: (token) => api.post('/public/alumni-update/check', { token }),
  submitUpdate: (token, update) => api.post('/public/alumni-update', { ...update, token }),
};

export const bigsAPI = {
  candidates: (q) => api.get('/bigs/candidates', { params: { q } }),
  mine: () => api.get('/bigs/me'),
  setMine: (body) => api.put('/bigs/me', body),
  confirm: (id) => api.post(`/bigs/requests/${id}/confirm`),
  decline: (id) => api.post(`/bigs/requests/${id}/decline`),
  queue: () => api.get('/bigs/queue'),
  approveLineage: (id, displayMode) => api.post(`/bigs/queue/lineage/${id}/approve`, { displayMode }),
  rejectLineage: (id) => api.post(`/bigs/queue/lineage/${id}/reject`),
  confirmUser: (id) => api.post(`/bigs/queue/users/${id}/confirm`),
  rejectUser: (id) => api.post(`/bigs/queue/users/${id}/reject`),
  setForUser: (id, body) => api.put(`/bigs/users/${id}`, body),
  setForAlum: (id, body) => api.put(`/bigs/alumni/${id}`, body),
  addLineage: (body) => api.post('/bigs/lineage', body),
  updateLineage: (id, body) => api.patch(`/bigs/lineage/${id}`, body),
  setLocked: (locked) => api.put('/bigs/settings', { locked }),
  pledges: () => api.get('/bigs/pledges'),
  assignPledges: (assignments) => api.put('/bigs/pledges', { assignments }),
};

export const lineageAPI = {
  tree: () => api.get('/lineage/tree'),
  person: (kind, id) => api.get(`/lineage/person/${kind}/${id}`),
  alum: (id) => api.get(`/lineage/alumni/${id}`),
};

export const featuresAPI = {
  get: () => api.get('/features'),
  set: (key, audience) => api.patch(`/features/${key}`, { audience }),
};

export const dashboardAPI = {
  home: () => api.get('/dashboard'),
};

export const starAPI = {
  list: (kind) => api.get('/stars', { params: { kind } }),
  add: (kind, id) => api.put(`/stars/${kind}/${id}`),
  remove: (kind, id) => api.delete(`/stars/${kind}/${id}`),
};

export const feedbackAPI = {
  pledges: () => api.get('/feedback/pledges'),
  currentWeek: () => api.get('/feedback/week'),
  create: (oneOnOne) => api.post('/feedback', oneOnOne),
  mine: () => api.get('/feedback/mine'),
  update: (id, oneOnOne) => api.put(`/feedback/${id}`, oneOnOne),
  remove: (id) => api.delete(`/feedback/${id}`),
  me: () => api.get('/feedback/me'),
  met: () => api.get('/feedback/met'),
  terms: () => api.get('/feedback/terms'),
  createTerm: (term) => api.post('/feedback/terms', term),
  updateTerm: (id, term) => api.put(`/feedback/terms/${id}`, term),
  activateTerm: (id) => api.post(`/feedback/terms/${id}/activate`),
  weeks: () => api.get('/feedback/weeks'),
  createWeek: (body) => api.post('/feedback/weeks', body),
  updateWeek: (id, week) => api.put(`/feedback/weeks/${id}`, week),
  removeWeek: (id) => api.delete(`/feedback/weeks/${id}`),
  adjust: (weekId, pledgeId, quota, note) => api.put('/feedback/adjustments', { weekId, pledgeId, quota, note }),
  dashboard: () => api.get('/feedback/dashboard'),
  pledge: (id) => api.get(`/feedback/pledges/${id}`),
  virtual: () => api.get('/feedback/virtual'),
  decideVirtual: (id, approve) => api.post(`/feedback/virtual/${id}`, { approve }),
  alumni: () => api.get('/feedback/alumni'),
  logAlumni: (entry) => api.post('/feedback/alumni', entry),
  removeAlumni: (id) => api.delete(`/feedback/alumni/${id}`),
  runSummaries: (weekId) => api.post('/feedback/summaries/run', weekId ? { weekId } : {}),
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