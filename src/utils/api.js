const API_BASE = (import.meta.env.VITE_API_BASE || 'https://b-chatseguro.onrender.com').replace(/\/+$/, '');

const jsonHeaders = { 'Content-Type': 'application/json' };

const apiFetch = async (path, options = {}) => {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { ...jsonHeaders, ...(options.headers || {}) },
    ...options,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const err = new Error(data.error || res.statusText);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
};

const randBytesBase64 = (len = 32) => {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let bin = '';
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin);
};

export const authApi = {
  login: (username, password) =>
    apiFetch('/login/', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: () => apiFetch('/logout/', { method: 'POST' }),
  register: payload => apiFetch('/register/', { method: 'POST', body: JSON.stringify(payload) }),
};

export const profileApi = {
  me: () => apiFetch('/profile/'),
  keys: () => apiFetch('/profile/keys/'),
  update: payload => apiFetch('/profile/', { method: 'PATCH', body: JSON.stringify(payload) }),
};

export const conversationApi = {
  list: () => apiFetch('/conversations/'),
  create: participantIds =>
    apiFetch('/conversations/', {
      method: 'POST',
      body: JSON.stringify({ participant_ids: participantIds }),
    }),
  messages: id => apiFetch(`/conversations/${id}/messages/`),
  remove: id => apiFetch(`/conversations/${id}/`, { method: 'DELETE' }),
};

export const messageApi = {
  sendEncrypted: payload => apiFetch('/messages/send/', { method: 'POST', body: JSON.stringify(payload) }),
  delete: id => apiFetch(`/messages/${id}/`, { method: 'DELETE' }),
};

export const usersApi = {
  list: () => apiFetch('/users/'),
  publicKey: userId => apiFetch(`/public-key/${userId}/`),
};

export const certificateApi = {
  verify: userId => apiFetch(`/certificate/${userId}/verify/`, { method: 'POST' }),
  revoke: (userId, reason) =>
    apiFetch(`/certificate/${userId}/revoke/`, { method: 'POST', body: JSON.stringify({ reason }) }),
};

export const labApi = {
  rsa: () => apiFetch('/lab/rsa/', { method: 'POST' }),
  dh: () => apiFetch('/lab/dh/', { method: 'POST' }),
  hybrid: plaintext => apiFetch('/lab/hybrid/', { method: 'POST', body: JSON.stringify({ plaintext }) }),
  pki: () => apiFetch('/lab/pki/', { method: 'GET' }), // note: requires auth
  hash: (data, algorithm = 'sha256') =>
    apiFetch('/hash/compute/', { method: 'POST', body: JSON.stringify({ data, algorithm }) }),
};

export const helpers = { randBytesBase64 };

export default apiFetch;
