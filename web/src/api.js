const BASE = import.meta.env.VITE_API_URL || '/api';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const API_BASE = BASE;

async function req(path, opts = {}) {
  let res;
  // Reading data is safe to repeat, so a dropped connection (common on weak mobile data) is retried twice. Saving data is never repeated.
  const tries = (opts.method || 'GET').toUpperCase() === 'GET' ? 3 : 1;
  for (let i = 0; i < tries; i++) {
    try {
      res = await fetch(BASE + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      if (![502, 504].includes(res.status) || i === tries - 1) break;
    } catch {
      if (i === tries - 1) throw Object.assign(new Error('Cannot reach the server.'), { down: true });
    }
    await sleep(1500 * (i + 1));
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

// Saves a file from a Blob. The link must be inside the page and the object URL must outlive the click,
// otherwise phones and some browsers silently drop the download.
export function saveBlob(blob, name) {
  const typed = blob.type ? blob : new Blob([blob], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(typed);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
}
export const photoUrl = (id) => `${BASE}/photos/${id}`;

export const api = {
  faq: () => req('/faq'),
  adminFaq: (t) => get('/admin/faq', t),
  addFaq: (t, b) => post('/admin/faq', t, b),
  patchFaq: (t, id, b) => patch(`/admin/faq/${id}`, t, b),
  delFaq: (t, id) => del(`/admin/faq/${id}`, t),
  settings: (t) => get('/admin/settings', t),
  saveSettings: (t, b) => put('/admin/settings', t, b),
  complete: (t, id) => post(`/admin/requests/${id}/complete`, t),
  ratingFollowup: (t, id) => post(`/admin/requests/${id}/rating-followup`, t),
  manualPayments: (t) => get('/admin/manual-payments', t),
  confirmManual: (t, id, reference) => post(`/admin/requests/${id}/confirm-manual`, t, { reference }),
  refundRequest: (t, id, reason) => post(`/admin/requests/${id}/refund`, t, { reason }),
  approvals: (t) => get('/admin/approvals', t),
  approve: (t, id, note) => post(`/admin/approvals/${id}/approve`, t, { note }),
  reject: (t, id, note) => post(`/admin/approvals/${id}/reject`, t, { note }),
  attention: (t) => get('/admin/attention', t),
  performance: (t, period) => get(`/admin/performance?period=${period}`, t),
  money: (t, period, date) => get(`/admin/money?period=${period}${date ? `&date=${date}` : ''}`, t),
  treasury: (t) => get('/admin/treasury', t),
  reconcile: (t, actual, note) => post('/admin/treasury/reconcile', t, { actual, note }),
  sweep: (t, amount, reason) => post('/admin/treasury/sweep', t, { amount, reason }),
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
  deleteStaff: (t, id) => del(`/admin/staff/${id}`, t),
  logout: (t) => post('/admin/logout', t, {}),
  forgot: (email) => req('/admin/forgot', { method: 'POST', body: JSON.stringify({ email }) }),
  resetCheck: (t) => req('/admin/reset-password/check?t=' + encodeURIComponent(t)),
  resetPassword: (token, password) => req('/admin/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }),
  resetLink: (t, id) => post(`/admin/staff/${id}/reset-link`, t, {}),
  shifts: (t, date) => get('/admin/shifts' + (date ? `?date=${date}` : ''), t),
  recheckPayments: (t) => post('/admin/payments/recheck', t, {}),
  resetMoney: (t, b) => post('/admin/money/reset', t, b),
  activity: (t, staff) => get('/admin/activity' + (staff ? `?staff=${staff}` : ''), t),
  banner: (t) => get('/admin/banner', t),
  saveBanner: (t, b) => put('/admin/banner', t, b),
  delProvider: (t, id) => del(`/admin/providers/${id}`, t),
  delTown: (t, id) => del(`/admin/towns/${id}`, t),
  // downloads a CSV with the login token (a plain link cannot send it)
  download: async (t, what) => {
    const res = await fetch(`${BASE}/admin/export/${what}`, { headers: authH(t) });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Download failed');
    saveBlob(await res.blob(), `qcz-${what}-${new Date().toISOString().slice(0, 10)}.csv`);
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
// Camera photos can arrive with an empty file type, rotated by EXIF, or as HEIC, so this decodes by content, not by file type.
const asDataUrl = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(new Error('Could not read that file.')); r.readAsDataURL(file); });
export async function compressImage(file, max = 1280, quality = 0.8) {
  if (!file) throw new Error('No photo was received. Please try again.');
  if (file.size === 0) throw new Error('The file is empty. Please choose another one.');
  // PDFs (and photo types the browser cannot shrink, such as HEIC) are sent as they are, up to the size limit
  const raw = async () => {
    if (file.size > 2.4e6) throw new Error('That file is too large (limit about 2.4 MB). Please choose a smaller one.');
    return asDataUrl(file);
  };
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) return raw();
  const name = String(file.name || '').toLowerCase();
  if (/\.(heic|heif)$/.test(name) || /hei[cf]/.test(file.type || '')) {
    // Safari converts these itself; if it did not, decoding below fails with a clear message
  }
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { bitmap = null; }
  if (!bitmap) bitmap = await new Promise((resolve) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
  if (!bitmap) return raw(); // cannot be decoded here (e.g. HEIC): send the original file
  const w = bitmap.width || bitmap.naturalWidth; const h = bitmap.height || bitmap.naturalHeight;
  if (!w || !h) throw new Error('Could not read that photo. Please take it again.');
  const scale = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close?.();
  const out = c.toDataURL('image/jpeg', quality);
  if (!out || out.length < 100) throw new Error('Could not process that photo. Please try again.');
  return out;
}
