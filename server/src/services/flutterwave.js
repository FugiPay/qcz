// Thin wrapper around Flutterwave v3 "Standard" (hosted checkout).
// Docs: https://developer.flutterwave.com/docs/collecting-payments/standard
const BASE = 'https://api.flutterwave.com/v3';

export const flwConfigured = () => !!process.env.FLW_SECRET_KEY;

async function call(path, opts = {}) {
  if (!flwConfigured()) throw Object.assign(new Error('Online payments are not set up yet.'), { status: 503 });
  const res = await fetch(BASE + path, {
    ...opts,
    headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status !== 'success') {
    console.error('Flutterwave error', res.status, data.message);
    throw Object.assign(new Error('The payment provider could not complete the request. Please try again.'), { status: 502 });
  }
  return data.data;
}

// Returns the hosted checkout URL to send the customer to.
export const createPaymentLink = async (payload) => (await call('/payments', { method: 'POST', body: JSON.stringify(payload) })).link;

// Always verify with Flutterwave before giving value. `id` is the numeric transaction id.
export const verifyTransaction = (id) => call(`/transactions/${encodeURIComponent(id)}/verify`);
