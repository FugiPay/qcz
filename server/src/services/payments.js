import crypto from 'crypto';
import Transaction from '../models/Transaction.js';
import Provider from '../models/Provider.js';
import Request from '../models/Request.js';
import Payment from '../models/Payment.js';
import { TIERS, SUBSCRIPTION_MONTHS, BILLING } from '../meta.js';
import { createPaymentLink, verifyTransaction } from './flutterwave.js';

const httpError = (status, message) => Object.assign(new Error(message), { status });
const webUrl = () => (process.env.WEB_URL || '').replace(/\/$/, '');
const newRef = (prefix) => `qcz-${prefix}-${crypto.randomBytes(8).toString('hex')}`;

async function startPayment({ purpose, amount, provider, request, tier, months, customer, description }) {
  if (!webUrl()) throw httpError(503, 'Online payments are not set up yet.');
  const email = customer.email || process.env.PAYMENT_EMAIL;
  if (!email) throw httpError(503, 'Online payments are not set up yet.');
  const txRef = newRef(purpose === 'subscription' ? 'sub' : 'fee');
  await Transaction.create({ txRef, purpose, amount, currency: BILLING.currencyCode, provider, request, tier, months });
  const link = await createPaymentLink({
    tx_ref: txRef,
    amount,
    currency: BILLING.currencyCode,
    redirect_url: `${webUrl()}/pay-result`,
    customer: { email, name: customer.name, phonenumber: customer.phone },
    customizations: { title: 'Quick Connect Zambia', description },
    meta: { purpose },
  });
  return { link, txRef, amount };
}

export function startSubscriptionPayment(provider, tierId, months, email) {
  const tier = TIERS.find((t) => t.id === tierId);
  if (!tier) throw httpError(400, 'Choose a tier');
  if (!SUBSCRIPTION_MONTHS.includes(Number(months))) throw httpError(400, 'Choose how many months to pay for');
  const m = Number(months);
  return startPayment({
    purpose: 'subscription', amount: tier.monthly * m, provider: provider._id, tier: tier.id, months: m,
    customer: { name: provider.fullName, phone: provider.phone, email },
    description: `${tier.name} subscription, ${m} month${m > 1 ? 's' : ''}`,
  });
}

export function startConnectionPayment(request) {
  return startPayment({
    purpose: 'connection', amount: request.connectionFee, request: request._id, provider: request.matchedProvider,
    customer: { name: request.fullName, phone: request.phone },
    description: 'Quick Connect Zambia connection fee',
  });
}

// Give the customer what they paid for. Runs once per successful transaction.
async function applyEffects(tx) {
  if (tx.purpose === 'subscription') {
    const p = await Provider.findById(tx.provider);
    if (!p) return;
    const start = p.paidUntil && p.paidUntil > new Date() ? new Date(p.paidUntil) : new Date();
    start.setMonth(start.getMonth() + tx.months);
    p.set({ plan: tx.tier, paidUntil: start });
    await p.save();
    await Payment.create({ kind: 'subscription', amount: tx.amount, provider: p._id, plan: tx.tier, months: tx.months, txRef: tx.txRef, method: 'flutterwave', note: 'Paid online (Flutterwave)' });
  } else {
    await Request.updateOne({ _id: tx.request, feeStatus: 'due' }, { feeStatus: 'paid' });
    await Payment.create({ kind: 'connection', amount: tx.amount, request: tx.request, provider: tx.provider, txRef: tx.txRef, method: 'flutterwave', note: 'Paid online (Flutterwave)' });
  }
}

// Verify a payment with Flutterwave and, if genuine and unseen, apply it. Safe to call repeatedly (redirect + webhook).
export async function settle(txRef, flwId) {
  const tx = await Transaction.findOne({ txRef });
  if (!tx) throw httpError(404, 'Unknown payment reference');
  if (tx.status === 'successful') return tx;
  if (!/^\d+$/.test(String(flwId))) throw httpError(400, 'Invalid transaction id');

  const v = await verifyTransaction(flwId);
  if (v.tx_ref !== tx.txRef) throw httpError(400, 'Payment reference mismatch');
  if (v.status !== 'successful') {
    if (v.status === 'failed') { tx.status = 'failed'; await tx.save(); }
    return tx;
  }
  if (v.currency !== tx.currency || Number(v.amount) < tx.amount) {
    tx.status = 'failed'; await tx.save();
    throw httpError(400, 'Payment amount did not match');
  }
  const claimed = await Transaction.findOneAndUpdate({ _id: tx._id, status: { $ne: 'successful' } }, { status: 'successful', flwId: String(flwId), paidAt: new Date() }, { new: true });
  if (!claimed) return Transaction.findById(tx._id); // another request settled it first
  await applyEffects(claimed);
  return claimed;
}
