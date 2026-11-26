const BASE = '/api/prompts';

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  list: (params) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null),
    );
    return request(`${BASE}?${qs}`);
  },
  meta: () => request(`${BASE}/meta`),
  stats: () => request(`${BASE}/stats`),
  create: (body) => request(BASE, { method: 'POST', body: JSON.stringify(body) }),
  upvote: (id) => request(`${BASE}/${id}/upvote`, { method: 'PATCH' }),
  copy: (id) => request(`${BASE}/${id}/copy`, { method: 'PATCH' }),
  remove: (id) => request(`${BASE}/${id}`, { method: 'DELETE' }),
};
