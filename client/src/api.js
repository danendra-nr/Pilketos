const VOTER_TOKEN_KEY = 'pilketos_voter_token';
const VOTER_INFO_KEY = 'pilketos_voter_info';
const ADMIN_TOKEN_KEY = 'pilketos_admin_token';
const ADMIN_INFO_KEY = 'pilketos_admin_info';

export function getVoterSession() {
  const token = sessionStorage.getItem(VOTER_TOKEN_KEY);
  const raw = sessionStorage.getItem(VOTER_INFO_KEY);
  if (!token || !raw) return null;
  try {
    return { token, voter: JSON.parse(raw) };
  } catch {
    return null;
  }
}

export function setVoterSession(token, voter) {
  sessionStorage.setItem(VOTER_TOKEN_KEY, token);
  sessionStorage.setItem(VOTER_INFO_KEY, JSON.stringify(voter));
}

export function clearVoterSession() {
  sessionStorage.removeItem(VOTER_TOKEN_KEY);
  sessionStorage.removeItem(VOTER_INFO_KEY);
}

export function getAdminSession() {
  const token = sessionStorage.getItem(ADMIN_TOKEN_KEY);
  const raw = sessionStorage.getItem(ADMIN_INFO_KEY);
  if (!token || !raw) return null;
  try {
    return { token, admin: JSON.parse(raw) };
  } catch {
    return null;
  }
}

export function setAdminSession(token, admin) {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  sessionStorage.setItem(ADMIN_INFO_KEY, JSON.stringify(admin));
}

export function clearAdminSession() {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  sessionStorage.removeItem(ADMIN_INFO_KEY);
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers,
    body:
      options.body instanceof FormData
        ? options.body
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = (data && data.error) || `Permintaan gagal (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}
