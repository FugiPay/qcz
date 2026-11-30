// Set to your deployed API (https) or your computer's LAN IP while testing, e.g. http://192.168.1.10:5000/api
export const API_URL = 'http://192.168.1.10:5000/api';

async function req(path, opts = {}) {
  const res = await fetch(API_URL + path, { ...opts, headers: { 'Content-Type': 'application/json' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { errors: data.errors });
  return data;
}

export const api = {
  meta: () => req('/meta'),
  listings: (params = {}) => req('/listings?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()),
  createListing: (b) => req('/listings', { method: 'POST', body: JSON.stringify(b) }),
};

export const waLink = (phone) => `https://wa.me/${String(phone).replace(/^0/, '260').replace('+', '')}`;
