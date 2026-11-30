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
  listings: (params = {}) => req('/listings?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v))),
  createListing: (b) => req('/listings', { method: 'POST', body: JSON.stringify(b) }),
  login: (password) => req('/admin/login', { method: 'POST', body: JSON.stringify({ password }) }),
  adminListings: (t) => req('/admin/listings', { headers: authH(t) }),
  patchListing: (t, id, b) => req(`/admin/listings/${id}`, { method: 'PATCH', body: JSON.stringify(b), headers: authH(t) }),
  deleteListing: (t, id) => req(`/admin/listings/${id}`, { method: 'DELETE', headers: authH(t) }),
};

export const waLink = (phone) => `https://wa.me/${String(phone).replace(/^0/, '260').replace('+', '')}`;
