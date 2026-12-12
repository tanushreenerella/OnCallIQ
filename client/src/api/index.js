import axios from 'axios';

const api = axios.create({ baseURL: '/api', withCredentials: true });

export function getErrorMessage(err) {
  return err.response?.data?.error || err.message;
}

export const auth = {
  me: () => api.get('/auth/me').then((res) => res.data.user),
  login: (credentials) => api.post('/auth/login', credentials).then((res) => res.data.user),
  signup: (details) => api.post('/auth/signup', details).then((res) => res.data.user),
  logout: () => api.post('/auth/logout').then((res) => res.data),
};

function crud(resource) {
  return {
    list: () => api.get(`/${resource}`).then((res) => res.data),
    get: (id) => api.get(`/${resource}/${id}`).then((res) => res.data),
    create: (body) => api.post(`/${resource}`, body).then((res) => res.data),
    update: (id, body) => api.patch(`/${resource}/${id}`, body).then((res) => res.data),
    remove: (id) => api.delete(`/${resource}/${id}`).then((res) => res.data),
  };
}

export const teams = {
  ...crud('teams'),
  getOncall: (teamId, at) =>
    api.get(`/teams/${teamId}/oncall`, { params: { at } }).then((res) => res.data),
  getGaps: (teamId, from, to) =>
    api.get(`/teams/${teamId}/gaps`, { params: { from, to } }).then((res) => res.data),
  getMyShifts: (teamId) => api.get(`/teams/${teamId}/shifts/mine`).then((res) => res.data),
  getMyAnalytics: (teamId) => api.get(`/teams/${teamId}/analytics/mine`).then((res) => res.data),
  getAnalytics: (teamId) => api.get(`/teams/${teamId}/analytics`).then((res) => res.data),
  simulate: (teamId, body) =>
    api.post(`/teams/${teamId}/simulate`, body).then((res) => res.data),
  compare: (teamId, body) =>
    api.post(`/teams/${teamId}/compare`, body).then((res) => res.data),
  fireAlert: (teamId, body) =>
    api.post(`/teams/${teamId}/alerts`, body).then((res) => res.data),
};

export const members = crud('members');
export const services = {
  ...crud('services'),
  impact: (id) => api.get(`/services/${id}/impact`).then((res) => res.data),
};
export const rotations = crud('rotations');
export const overrides = crud('overrides');
export const policies = crud('policies');

export const incidents = {
  list: () => api.get('/incidents').then((res) => res.data),
  mine: () => api.get('/incidents/mine').then((res) => res.data),
  get: (id) => api.get(`/incidents/${id}`).then((res) => res.data),
  ack: (id) => api.post(`/incidents/${id}/ack`).then((res) => res.data),
  resolve: (id) => api.post(`/incidents/${id}/resolve`).then((res) => res.data),
  addNote: (id, text) => api.post(`/incidents/${id}/notes`, { text }).then((res) => res.data),
};

export const notifications = {
  unread: () => api.get('/notifications', { params: { unread: true } }).then((res) => res.data),
  markRead: (notificationIds) =>
    api.post('/notifications/read', { notificationIds }).then((res) => res.data),
};

export const integrations = {
  listKeys: () => api.get('/integrations/keys').then((res) => res.data),
  createKey: (body) => api.post('/integrations/keys', body).then((res) => res.data),
  revokeKey: (id) => api.delete(`/integrations/keys/${id}`).then((res) => res.data),
};
