import axios from 'axios';

const api = axios.create({ baseURL: '/api', withCredentials: true });

const UNIT_SUFFIXES = {
  timeoutMin: 'minute',
};

const FIELD_LABEL_OVERRIDES = {
  timeoutMin: 'Timeout',
};

function humanizeField(segment) {
  return FIELD_LABEL_OVERRIDES[segment] || segment.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}

// Collapses a Zod issue path ("levels.0.timeoutMin") into a readable label
// ("Level 1 timeout"), replacing array indices with 1-based "<Singular> N".
function labelForPath(path) {
  const segments = path.split('.');
  const words = [];
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const next = segments[i + 1];
    if (/^\d+$/.test(next)) {
      const singular = segment.endsWith('s') ? segment.slice(0, -1) : segment;
      words.push(`${singular} ${Number(next) + 1}`);
      i++;
    } else if (!/^\d+$/.test(segment)) {
      words.push(humanizeField(segment));
    }
  }
  const label = words.join(' ');
  return label.charAt(0).toUpperCase() + label.slice(1).toLowerCase();
}

function translateIssue(segment) {
  const separator = segment.indexOf(': ');
  if (separator === -1) return segment;

  const path = segment.slice(0, separator);
  const message = segment.slice(separator + 1);

  if (message === 'to must be after from') {
    return 'End time must be after start time';
  }

  if (message === 'Invalid email address') {
    return 'Enter a valid email address';
  }

  if (message.endsWith(', received undefined')) {
    return `${labelForPath(path)} is required`;
  }

  const stringTooSmall = message.match(/^Too small: expected string to have >=(\d+) characters$/);
  if (stringTooSmall) {
    return `${labelForPath(path)} must be at least ${stringTooSmall[1]} characters`;
  }

  const numberTooSmall = message.match(/^Too small: expected number to be >=(\d+)$/);
  if (numberTooSmall) {
    const minimum = Number(numberTooSmall[1]);
    const field = path.split('.').pop();
    const unit = UNIT_SUFFIXES[field];
    const suffix = unit ? ` ${unit}${minimum === 1 ? '' : 's'}` : '';
    return `${labelForPath(path)} must be at least ${minimum}${suffix}`;
  }

  return segment;
}

export function getErrorMessage(err) {
  const serverMessage = err.response?.data?.error;
  if (!serverMessage) return err.message;
  return serverMessage.split('; ').map(translateIssue).join('; ');
}

export const auth = {
  me: () => api.get('/auth/me').then((res) => res.data.user),
  login: (credentials) => api.post('/auth/login', credentials).then((res) => res.data.user),
  signup: (details) => api.post('/auth/signup', details).then((res) => res.data.user),
  logout: () => api.post('/auth/logout').then((res) => res.data),
  changePassword: (passwords) => api.patch('/auth/password', passwords).then((res) => res.data),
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
