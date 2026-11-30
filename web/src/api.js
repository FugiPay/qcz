const BASE = import.meta.env.VITE_API_URL || '/api';

async function req(path, opts = {}) {
  const res = await fetch(BASE + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { errors: data.errors, status: res.status, code: data.code });
  return data;
}

const authH = (t) => ({ Authorization: `Bearer ${t}` });
const post = (path, t, body = {}) => req(path, { method: 'POST', body: JSON.stringify(body), headers: authH(t) });

export const api = {
  meta: () => req('/meta'),
  providers: (params = {}) => req('/providers?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v))),
  createRequest: (b) => req('/requests', { method: 'POST', body: JSON.stringify(b) }),
  createProvider: (b) => req('/providers', { method: 'POST', body: JSON.stringify(b) }),
  login: (password) => req('/admin/login', { method: 'POST', body: JSON.stringify({ password }) }),
  adminRequests: (t) => req('/admin/requests', { headers: authH(t) }),
  adminProviders: (t) => req('/admin/providers', { headers: authH(t) }),
  summary: (t) => req('/admin/summary', { headers: authH(t) }),
  patchRequest: (t, id, b) => req(`/admin/requests/${id}`, { method: 'PATCH', body: JSON.stringify(b), headers: authH(t) }),
  patchProvider: (t, id, b) => req(`/admin/providers/${id}`, { method: 'PATCH', body: JSON.stringify(b), headers: authH(t) }),
  match: (t, id, providerId, override) => post(`/admin/requests/${id}/match`, t, { providerId, override }),
  unmatch: (t, id) => post(`/admin/requests/${id}/unmatch`, t),
  feePaid: (t, id) => post(`/admin/requests/${id}/fee-paid`, t),
  subscribe: (t, id, b) => post(`/admin/providers/${id}/subscription`, t, b),
  paySubscription: (b) => req('/pay/subscription', { method: 'POST', body: JSON.stringify(b) }),
  verifyPayment: (qs) => req('/pay/verify?' + qs),
  requestPayLink: (t, id) => post(`/admin/requests/${id}/pay-link`, t),
  providerPayLink: (t, id, b) => post(`/admin/providers/${id}/pay-link`, t, b),
  providerPayments: (t, id) => req(`/admin/providers/${id}/payments`, { headers: authH(t) }),
};

export const waLink = (phone) => `https://wa.me/${String(phone).replace(/^0/, '260').replace('+', '')}`;
export const savedCity = () => { try { return localStorage.getItem('qcz_city') || ''; } catch { return ''; } };
export const saveCity = (c) => { try { localStorage.setItem('qcz_city', c); } catch { /* ignore */ } };
export const tierOf = (meta, id) => meta.tiers.find((t) => t.id === id);
export const money = (n) => `K${Number(n || 0).toLocaleString()}`;
