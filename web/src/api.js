const BASE = import.meta.env.VITE_API_URL || '/api';

async function req(path, opts = {}) {
  let res;
  try {
    res = await fetch(BASE + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  } catch {
    throw Object.assign(new Error('Cannot reach the server.'), { down: true });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { errors: data.errors, status: res.status, code: data.code, down: res.status === 503 || res.status === 502 || res.status === 504 });
  return data;
}

const authH = (t) => ({ Authorization: `Bearer ${t}` });
const send = (method) => (path, t, body = {}) => req(path, { method, body: JSON.stringify(body), headers: authH(t) });
const post = send('POST'), patch = send('PATCH'), put = send('PUT');
const del = (path, t) => req(path, { method: 'DELETE', headers: authH(t) });
const get = (path, t) => req(path, { headers: authH(t) });

export const photoUrl = (id) => `${BASE}/photos/${id}`;

export const api = {
  rateInfo: (token) => req(`/rate/${token}`),
  rate: (token, b) => req(`/rate/${token}`, { method: 'POST', body: JSON.stringify(b) }),
  ratingLink: (t, id) => post(`/admin/requests/${id}/rating-link`, t),
  providerPhotos: (t, id) => get(`/admin/providers/${id}/photos`, t),
  addPhotos: (t, id, photos) => post(`/admin/providers/${id}/photos`, t, { photos }),
  patchPhoto: (t, id, approved) => patch(`/admin/photos/${id}`, t, { approved }),
  delPhoto: (t, id) => del(`/admin/photos/${id}`, t),
  meta: () => req('/meta'),
  terms: () => req('/terms'),
  providers: (params = {}) => req('/providers?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v))),
  createRequest: (b) => req('/requests', { method: 'POST', body: JSON.stringify(b) }),
  createProvider: (b) => req('/providers', { method: 'POST', body: JSON.stringify(b) }),
  walletLookup: (phone) => req('/pay/wallet/lookup', { method: 'POST', body: JSON.stringify({ phone }) }),
  walletPay: (b) => req('/pay/wallet', { method: 'POST', body: JSON.stringify(b) }),
  verifyPayment: (qs) => req('/pay/verify?' + qs),
  // admin
  login: (email, password) => req('/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: (t) => get('/admin/me', t),
  staff: (t) => get('/admin/staff', t),
  addStaff: (t, b) => post('/admin/staff', t, b),
  patchStaff: (t, id, b) => patch(`/admin/staff/${id}`, t, b),
  activity: (t, staff) => get('/admin/activity' + (staff ? `?staff=${staff}` : ''), t),
  banner: (t) => get('/admin/banner', t),
  saveBanner: (t, b) => put('/admin/banner', t, b),
  delProvider: (t, id) => del(`/admin/providers/${id}`, t),
  delTown: (t, id) => del(`/admin/towns/${id}`, t),
  // downloads a CSV with the login token (a plain link cannot send it)
  download: async (t, what) => {
    const res = await fetch(`${BASE}/admin/export/${what}`, { headers: authH(t) });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Download failed');
    const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = `qcz-${what}.csv`; a.click(); URL.revokeObjectURL(a.href);
  },
  adminRequests: (t) => get('/admin/requests', t),
  adminProviders: (t) => get('/admin/providers', t),
  summary: (t) => get('/admin/summary', t),
  lines: (t) => get('/admin/lines', t),
  patchRequest: (t, id, b) => patch(`/admin/requests/${id}`, t, b),
  match: (t, id, providerId, override) => post(`/admin/requests/${id}/match`, t, { providerId, override }),
  unmatch: (t, id) => post(`/admin/requests/${id}/unmatch`, t),
  unmatched: (t, id, reason) => post(`/admin/requests/${id}/unmatched`, t, { reason }),
  createProviderAdmin: (t, b) => post('/admin/providers', t, b),
  updateProvider: (t, id, b) => put(`/admin/providers/${id}`, t, b),
  patchProvider: (t, id, b) => patch(`/admin/providers/${id}`, t, b),
  kyc: (t, id) => get(`/admin/providers/${id}/kyc`, t),
  wallet: (t, id, b) => post(`/admin/providers/${id}/wallet`, t, b),
  strike: (t, id, b) => post(`/admin/providers/${id}/strike`, t, b),
  providerPayments: (t, id) => get(`/admin/providers/${id}/payments`, t),
  createLine: (t, b) => post('/admin/lines', t, b),
  patchLine: (t, id, b) => patch(`/admin/lines/${id}`, t, b),
  addSub: (t, id, b) => post(`/admin/lines/${id}/subservices`, t, b),
  patchSub: (t, id, sid, b) => patch(`/admin/lines/${id}/subservices/${sid}`, t, b),
  towns: (t) => get('/admin/towns', t),
  delKyc: (t, id) => del(`/admin/kyc/${id}`, t),
  uploadKyc: (t, id, kyc) => post(`/admin/providers/${id}/kyc`, t, { kyc }),
  addTown: (t, b) => post('/admin/towns', t, b),
  patchTown: (t, id, b) => patch(`/admin/towns/${id}`, t, b),
};

export const waLink = (phone) => `https://wa.me/${String(phone).replace(/^0/, '260').replace('+', '')}`;
export const savedCity = () => { try { return localStorage.getItem('qcz_city') || ''; } catch { return ''; } };
export const saveCity = (c) => { try { localStorage.setItem('qcz_city', c); } catch { /* ignore */ } };
export const money = (n) => `K${Number(n || 0).toLocaleString()}`;
export const slotName = { nrcFront: 'NRC front', nrcBack: 'NRC back', selfie: 'Selfie holding NRC', proof: 'Skill / licence / asset proof' };

// Shrinks a photo in the browser before upload (phones take 4 MB+ pictures). Returns a JPEG data URL.
export function compressImage(file, max = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) return reject(new Error('Please choose a photo (JPG or PNG)'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo')); };
    img.src = url;
  });
}
