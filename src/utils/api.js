const hasWindow = typeof window !== 'undefined';

const isLocalBrowserOrigin = () => {
  if (!hasWindow) {
    return false;
  }

  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
};

const resolveApiBase = () => {
  const configuredBase = import.meta.env.VITE_API_BASE?.trim();
  if (configuredBase) {
    return configuredBase.replace(/\/+$/, '');
  }

  if (import.meta.env.DEV || isLocalBrowserOrigin()) {
    return '/api';
  }

  return 'https://b-chatseguro.onrender.com';
};

const API_BASE = resolveApiBase();
const AUTH_STORAGE_KEY = 'chatseguro_basic_auth';

const jsonHeaders = { 'Content-Type': 'application/json' };

const getStoredAuthToken = () => {
  if (!hasWindow) {
    return '';
  }

  return window.sessionStorage.getItem(AUTH_STORAGE_KEY) || '';
};

const setStoredAuthToken = token => {
  if (!hasWindow) {
    return;
  }

  if (!token) {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
    return;
  }

  window.sessionStorage.setItem(AUTH_STORAGE_KEY, token);
};

const buildBasicAuthToken = (username, password) => {
  const credentials = `${username}:${password}`;
  return `Basic ${btoa(credentials)}`;
};

const parseResponseBody = text => {
  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
};

const apiFetch = async (path, options = {}) => {
  const { skipAuth = false, ...requestOptions } = options;
  const authToken = !skipAuth ? getStoredAuthToken() : '';
  const headers = {
    ...jsonHeaders,
    ...(authToken ? { Authorization: authToken } : {}),
    ...(requestOptions.headers || {}),
  };
  let res;

  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      headers,
      ...requestOptions,
    });
  } catch (cause) {
    const err = new Error('Nao foi possivel contactar o backend.');
    err.cause = cause;
    err.isNetworkError = true;
    throw err;
  }

  const text = await res.text();
  const data = parseResponseBody(text);
  if (!res.ok) {
    const err = new Error(data.error || data.detail || res.statusText || 'Erro ao comunicar com o backend.');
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
  login: async (username, password) => {
    setStoredAuthToken('');
    const res = await apiFetch('/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
      skipAuth: true,
    });
    setStoredAuthToken(buildBasicAuthToken(username, password));
    return res;
  },
  logout: async () => {
    try {
      return await apiFetch('/logout/', { method: 'POST' });
    } finally {
      setStoredAuthToken('');
    }
  },
  register: payload => apiFetch('/register/', { method: 'POST', body: JSON.stringify(payload), skipAuth: true }),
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
export const authStorage = {
  getToken: getStoredAuthToken,
  setBasicCredentials: (username, password) => setStoredAuthToken(buildBasicAuthToken(username, password)),
  clear: () => setStoredAuthToken(''),
};

export default apiFetch;
