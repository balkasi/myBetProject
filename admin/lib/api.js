'use client';

const BASE = '/api'; // next.config.js rewrite ile backend'e yönlenir

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('skorio_admin_token');
}

export function saveToken(token) {
  localStorage.setItem('skorio_admin_token', token);
}

export function clearToken() {
  localStorage.removeItem('skorio_admin_token');
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });

  if (res.status === 401) {
    clearToken();
    window.location.href = '/login';
    return;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Sunucu hatası.');
  return data;
}
