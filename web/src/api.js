const BASE = import.meta.env.VITE_API_URL || '/api';

async function req(path, opts = {}) {
  const res = await fetch(BASE + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { errors: data.errors, status: res.status });
  return data;
}

const authH = (t) => ({ Authorization: `Bearer ${t}` });

export const api = {
  meta: () => req('/meta'),
  artisans: (params = {}) => req('/providers?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v))),
  createRequest: (b) => req('/requests', { method: 'POST', body: JSON.stringify(b) }),
  createProvider: (b) => req('/providers', { method: 'POST', body: JSON.stringify(b) }),
  login: (password) => req('/admin/login', { method: 'POST', body: JSON.stringify({ password }) }),
  adminRequests: (t) => req('/admin/requests', { headers: authH(t) }),
  adminProviders: (t) => req('/admin/providers', { headers: authH(t) }),
  patchRequest: (t, id, b) => req(`/admin/requests/${id}`, { method: 'PATCH', body: JSON.stringify(b), headers: authH(t) }),
  patchProvider: (t, id, b) => req(`/admin/providers/${id}`, { method: 'PATCH', body: JSON.stringify(b), headers: authH(t) }),
};
