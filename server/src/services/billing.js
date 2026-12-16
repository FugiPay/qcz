import Provider from '../models/Provider.js';
import Payment from '../models/Payment.js';

const httpError = (status, message, code) => Object.assign(new Error(message), { status, code });

// Bundle leads are used first, the wallet pays for whatever is left.
export function splitCost(p, cost) {
  const fromBundle = Math.min(p.bundleLeads || 0, cost.leads);
  const cash = (cost.leads - fromBundle) * cost.unitPrice;
  return { fromBundle, cash };
}
export const canAfford = (p, cost) => (p.walletBalance || 0) >= splitCost(p, cost).cash;

export const isSuspended = (p) => !!p.suspendedUntil && p.suspendedUntil > new Date();
export const isAvailable = (p) => p.status === 'verified' && p.active !== false && !isSuspended(p);

// Charge the provider for a confirmed lead. Conditions in the update make it safe against two staff matching at once.
export async function chargeLead(provider, request, cost) {
  const { fromBundle, cash } = splitCost(provider, cost);
  const upd = await Provider.findOneAndUpdate(
    { _id: provider._id, walletBalance: { $gte: cash }, bundleLeads: { $gte: fromBundle } },
    { $inc: { walletBalance: -cash, bundleLeads: -fromBundle } },
    { new: true }
  );
  if (!upd) throw httpError(409, `${provider.businessName || provider.fullName} has no wallet balance for this lead. Dispatch is paused until they top up.`, 'WALLET_EMPTY');
  await Payment.create({ kind: 'lead', amount: cost.total, walletDelta: -cash, leadsDelta: -fromBundle, provider: provider._id, request: request._id, note: `${request.service}${cost.leads > 1 ? ` x${cost.leads}` : ''}` });
  return { amount: cash, leads: fromBundle };
}

export async function refundLead(request) {
  const c = request.leadCharge;
  if (!c || (!c.amount && !c.leads) || !request.matchedProvider) return;
  await Provider.updateOne({ _id: request.matchedProvider }, { $inc: { walletBalance: c.amount || 0, bundleLeads: c.leads || 0 } });
  await Payment.create({ kind: 'refund', amount: c.amount || 0, walletDelta: c.amount || 0, leadsDelta: c.leads || 0, provider: request.matchedProvider, request: request._id, note: 'Request unmatched' });
}

// Staff or payment: add to a wallet. Positive or negative.
export async function adjustWallet(providerId, { money = 0, leads = 0, kind = 'adjustment', note, amount = 0, plan, txRef, method = 'manual', gatewayFee = 0, feePaidBy = '' }) {
  const filter = { _id: providerId };
  if (money < 0) filter.walletBalance = { $gte: -money };
  if (leads < 0) filter.bundleLeads = { $gte: -leads };
  const upd = await Provider.findOneAndUpdate(filter, { $inc: { walletBalance: money, bundleLeads: leads } }, { new: true });
  if (!upd) throw httpError(400, 'That would take the wallet below zero');
  await Payment.create({ kind, amount, walletDelta: money, leadsDelta: leads, provider: providerId, plan, txRef, method, gatewayFee, feePaidBy, note });
  return upd;
}
