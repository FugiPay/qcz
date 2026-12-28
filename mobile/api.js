// Set to your deployed API (https) or your computer's LAN IP while testing, e.g. http://192.168.1.10:5000/api
export const API_URL = 'https://qcz-api.onrender.com/api';

// Public address of the web app (provider wallet top-ups open here)
export const WEB_URL = 'https://qczambia.web.app';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function req(path, opts = {}) {
  let res;
  // Reading data is safe to repeat, so a dropped mobile connection is retried twice. Saving data is never repeated.
  const tries = (opts.method || 'GET').toUpperCase() === 'GET' ? 3 : 1;
  for (let i = 0; i < tries; i++) {
    try {
      res = await fetch(API_URL + path, { ...opts, headers: { 'Content-Type': 'application/json' } });
      if (![502, 504].includes(res.status) || i === tries - 1) break;
    } catch {
      if (i === tries - 1) throw Object.assign(new Error('Cannot reach the server.'), { down: true });
    }
    await sleep(1500 * (i + 1));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { errors: data.errors, code: data.code, status: res.status, down: [502, 503, 504].includes(res.status) });
  return data;
}

export const money = (n) => `K${Number(n || 0).toLocaleString()}`;

export const api = {
  meta: () => req('/meta'),
  faq: () => req('/faq'),
  terms: () => req('/terms'),
  providers: (params = {}) => req('/providers?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()),
  createRequest: (b) => req('/requests', { method: 'POST', body: JSON.stringify(b) }),
  requestStatus: (id) => req(`/requests/${id}/status`),
  walletLookup: (phone) => req('/pay/wallet/lookup', { method: 'POST', body: JSON.stringify({ phone }) }),
  walletPay: (b) => req('/pay/wallet', { method: 'POST', body: JSON.stringify(b) }),
  createProvider: (b) => req('/providers', { method: 'POST', body: JSON.stringify(b) }),
};
