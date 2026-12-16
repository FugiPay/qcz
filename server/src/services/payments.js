import crypto from 'crypto';
import Transaction from '../models/Transaction.js';
import Request from '../models/Request.js';
import Payment from '../models/Payment.js';
import { BILLING } from '../meta.js';
import { getBookingFee } from './config.js';
import { adjustWallet } from './billing.js';
import { announceRequest } from './notify.js';
import { createPaymentLink, verifyTransaction, verifyByReference } from './flutterwave.js';

const httpError = (status, message) => Object.assign(new Error(message), { status, code: status === 503 ? 'PAYMENTS_OFF' : undefined });
const webUrl = () => (process.env.WEB_URL || '').replace(/\/$/, '');
const newRef = (prefix) => `qcz-${prefix}-${crypto.randomBytes(8).toString('hex')}`;

export const paymentsReady = () => !!(process.env.FLW_SECRET_KEY && webUrl() && process.env.PAYMENT_EMAIL);

async function startPayment({ purpose, amount, provider, request, planKey, planName, leads, customer, description }) {
  if (!paymentsReady()) throw httpError(503, 'Online payments are not set up yet. Please call or WhatsApp 0976 392 848.');
  const txRef = newRef(purpose);
  await Transaction.create({ txRef, purpose, amount, currency: BILLING.currencyCode, provider, request, planKey, planName, leads });
  const link = await createPaymentLink({
    tx_ref: txRef, amount, currency: BILLING.currencyCode, redirect_url: `${webUrl()}/pay-result`,
    customer: { email: customer.email || process.env.PAYMENT_EMAIL, name: customer.name, phonenumber: customer.phone },
    customizations: { title: 'Quick Connect Zambia', description },
    meta: { purpose },
  });
  return { link, txRef, amount };
}

// Client's K5 booking fee, paid before the request is submitted
export const startBookingPayment = async (request) =>
  startPayment({ purpose: 'booking', amount: await getBookingFee(), request: request._id, customer: { name: request.fullName, phone: request.phone }, description: `Booking fee, ${request.service}` });

// Provider wallet top-up (any amount above the minimum) or a prepaid pack of leads
export const startTopupPayment = (provider, amount, email) =>
  startPayment({ purpose: 'topup', amount, provider: provider._id, customer: { name: provider.fullName, phone: provider.phone, email }, description: `Wallet top-up K${amount}` });
export const startPlanPayment = (provider, plan, email) =>
  startPayment({ purpose: 'plan', amount: plan.price, provider: provider._id, planKey: plan.key, planName: plan.name, leads: plan.leads, customer: { name: provider.fullName, phone: provider.phone, email }, description: plan.name });

// Give the customer what they paid for. Runs once per successful transaction.
async function applyEffects(tx) {
  if (tx.purpose === 'booking') {
    const r = await Request.findOneAndUpdate({ _id: tx.request, status: 'awaiting_payment' }, { status: 'new', bookingStatus: 'paid', bookingFee: tx.amount, submittedAt: new Date() }, { new: true });
    await Payment.create({ kind: 'booking', amount: tx.amount, request: tx.request, txRef: tx.txRef, method: 'flutterwave', gatewayFee: tx.gatewayFee, feePaidBy: tx.feePaidBy, note: 'Booking fee (Flutterwave)' });
    if (r) announceRequest(r);
  } else if (tx.purpose === 'topup') {
    await adjustWallet(tx.provider, { money: tx.amount, kind: 'topup', amount: tx.amount, txRef: tx.txRef, method: 'flutterwave', gatewayFee: tx.gatewayFee, feePaidBy: tx.feePaidBy, note: 'Wallet top-up (Flutterwave)' });
  } else {
    await adjustWallet(tx.provider, { leads: tx.leads || 0, kind: 'plan', amount: tx.amount, plan: tx.planName, txRef: tx.txRef, method: 'flutterwave', gatewayFee: tx.gatewayFee, feePaidBy: tx.feePaidBy, note: `${tx.planName} (Flutterwave)` });
  }
}

// Verify a payment with Flutterwave and, if genuine and unseen, apply it. Safe to call repeatedly (redirect + webhook + background check).
// Without a transaction id (customer closed the page, or the redirect lost it) it looks the payment up by our own reference.
export async function settle(txRef, flwId) {
  const tx = await Transaction.findOne({ txRef });
  if (!tx) throw httpError(404, 'Unknown payment reference');
  if (tx.status === 'successful') return tx;

  let v;
  if (flwId && /^\d+$/.test(String(flwId))) v = await verifyTransaction(flwId);
  else v = await verifyByReference(txRef);
  if (!v) return tx; // nothing completed on Flutterwave yet
  if (v.tx_ref !== tx.txRef) throw httpError(400, 'Payment reference mismatch');
  if (v.status !== 'successful') {
    if (v.status === 'failed') { tx.status = 'failed'; await tx.save(); }
    return tx;
  }
  // The customer may have paid extra to cover the gateway fee (charged_amount). Never accept LESS than the price.
  const paid = Number(v.charged_amount ?? v.amount);
  if (v.currency !== tx.currency || Number(v.amount) < tx.amount || paid < tx.amount) {
    tx.status = 'failed'; await tx.save();
    throw httpError(400, 'Payment amount did not match');
  }
  const fee = Math.max(0, Number(v.app_fee ?? 0) || 0);
  const feePaidBy = paid > tx.amount + 0.001 ? 'client' : 'qcz';
  const claimed = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: { $ne: 'successful' } },
    { status: 'successful', flwId: String(v.id || flwId || ''), paidAt: new Date(), gatewayFee: feePaidBy === 'client' ? Math.round((paid - tx.amount) * 100) / 100 : fee, feePaidBy },
    { new: true }
  );
  if (!claimed) return Transaction.findById(tx._id);
  await applyEffects(claimed);
  return claimed;
}

// Background safety net: ask Flutterwave about every payment still pending, so Money updates even when the
// customer never returned to the site and no webhook arrived. Returns how many were completed.
export async function reconcilePending({ limit = 25, minAgeMs = 20000 } = {}) {
  if (!process.env.FLW_SECRET_KEY) return { checked: 0, completed: 0 };
  const list = await Transaction.find({ status: 'pending', createdAt: { $lt: new Date(Date.now() - minAgeMs), $gt: new Date(Date.now() - 3 * 864e5) } }).sort('createdAt').limit(limit);
  let completed = 0;
  for (const t of list) {
    try { const r = await settle(t.txRef); if (r.status === 'successful') completed++; }
    catch (e) { console.error('Reconcile failed', t.txRef, e.message); }
  }
  return { checked: list.length, completed };
}
