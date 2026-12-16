import { Router } from 'express';
import mongoose from 'mongoose';
import Request from '../models/Request.js';
import Provider from '../models/Provider.js';
import Payment from '../models/Payment.js';
import ClientCredit from '../models/ClientCredit.js';
import FaqItem from '../models/FaqItem.js';
import Approval from '../models/Approval.js';
import TreasuryEntry from '../models/TreasuryEntry.js';
import Shift from '../models/Shift.js';
import Transaction from '../models/Transaction.js';
import { auth, only, SENIOR } from '../services/authz.js';
import { audit } from '../services/staff.js';
import { adjustWallet } from '../services/billing.js';
import { announceRequest } from '../services/notify.js';
import { getBookingFee, getUssdRaw, writeSetting, getGatewayPct, getContact, getGatewayPayer, getMoneyBaseline, NETWORKS, DEFAULT_USSD } from '../services/config.js';
import { reconcilePending } from '../services/payments.js';
import { reqCode, provCode } from '../services/codes.js';
import { isOverdue } from '../hours.js';
import { SLA_MINUTES, BILLING } from '../meta.js';

// Dashboard features added in update 18: FAQ editor, settings (booking fee, USSD, gateway fee), manual payments, K5 cash refunds,
// two-person approvals, Needs Attention queue, Money & Ledger, Treasury & Escrow.
const router = Router();
const validId = (id) => mongoose.isValidObjectId(id);
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const httpError = (status, message) => Object.assign(new Error(message), { status });
const who = (req) => ({ id: req.staff?.id, name: req.staff?.name || 'Admin' });
const K = (n) => `K${Number(n || 0).toLocaleString('en', { maximumFractionDigits: 2 })}`;

// ---------- time ranges (Zambia time, UTC+2, no daylight saving)
const TZ = '+02:00';
const todayStr = () => new Date(Date.now() + 2 * 36e5).toISOString().slice(0, 10);
const dayStart = (ymd) => new Date(`${ymd}T00:00:00${TZ}`);
function range(period, date) {
  const ymd = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : todayStr();
  const d0 = dayStart(ymd);
  if (period === 'day') return { from: d0, to: new Date(+d0 + 864e5), label: ymd };
  if (period === 'week') return { from: new Date(+d0 - 6 * 864e5), to: new Date(+d0 + 864e5), label: 'Last 7 days' };
  if (period === 'month') {
    const [y, m] = ymd.split('-').map(Number);
    const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
    return { from: dayStart(`${ymd.slice(0, 7)}-01`), to: dayStart(`${next}-01`), label: new Date(`${ymd.slice(0, 7)}-15T00:00:00${TZ}`).toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'Africa/Lusaka' }) };
  }
  return { from: null, to: null, label: 'All time' };
}
// "Reset Money to zero" sets a baseline: nothing before it is counted in Money, Ledger or Treasury (nothing is deleted)
const withinPlain = (r, field = 'createdAt') => (r.from ? { [field]: { $gte: r.from, $lt: r.to } } : {});
let BASE = null;
router.use(async (_req, _res, next) => { try { BASE = await getMoneyBaseline(); } catch { BASE = null; } next(); });
const within = (r, field = 'createdAt') => {
  const from = r.from ? (BASE && BASE > r.from ? BASE : r.from) : BASE;
  if (!from) return {};
  return { [field]: r.to ? { $gte: from, $lt: r.to } : { $gte: from } };
};

// ---------- public FAQ
router.get('/faq', async (_req, res) => {
  const list = await FaqItem.find({ hidden: false }).sort({ order: 1, createdAt: 1 }).lean();
  res.json(list.map((f) => ({ id: f._id, tab: f.tab, q: f.q, a: f.a })));
});

// ---------- FAQ editor (Top-Level Admin)
router.get('/admin/faq', auth, only(...SENIOR), async (_req, res) => res.json(await FaqItem.find().sort({ order: 1, createdAt: 1 })));
router.post('/admin/faq', auth, only('admin'), async (req, res) => {
  const b = req.body || {};
  if (!['clients', 'providers', 'hours'].includes(b.tab) || !str(b.q) || !str(b.a, 3000)) return res.status(400).json({ error: 'Choose a tab and fill in the question and the answer' });
  const last = await FaqItem.findOne({ tab: b.tab }).sort('-order');
  const d = await FaqItem.create({ tab: b.tab, q: str(b.q), a: str(b.a, 3000), order: (last?.order || 0) + 1 });
  await audit(req, 'Added Q&A', d.q);
  res.status(201).json(d);
});
router.patch('/admin/faq/:id', auth, only('admin'), async (req, res) => {
  const b = req.body || {}; const upd = {};
  if (typeof b.q === 'string' && b.q.trim()) upd.q = str(b.q);
  if (typeof b.a === 'string' && b.a.trim()) upd.a = str(b.a, 3000);
  if (typeof b.hidden === 'boolean') upd.hidden = b.hidden;
  if (Number.isFinite(Number(b.order))) upd.order = Number(b.order);
  const d = validId(req.params.id) && (await FaqItem.findByIdAndUpdate(req.params.id, upd, { new: true }));
  if (!d) return res.status(404).json({ error: 'Not found' });
  await audit(req, 'Edited Q&A', d.q);
  res.json(d);
});
router.delete('/admin/faq/:id', auth, only('admin'), async (req, res) => {
  const d = validId(req.params.id) && (await FaqItem.findByIdAndDelete(req.params.id));
  if (d) await audit(req, 'Deleted Q&A', d.q);
  res.json({ ok: true });
});

// ---------- settings: booking fee, manual USSD details, gateway fee estimate
const settingsOut = async () => ({ bookingFee: await getBookingFee(), ussd: await getUssdRaw(), gatewayFeePct: await getGatewayPct(), gatewayPayer: await getGatewayPayer(), contact: await getContact(), moneyBaseline: await getMoneyBaseline() });
router.get('/admin/settings', auth, only(...SENIOR), async (_req, res) => res.json(await settingsOut()));
router.put('/admin/settings', auth, only('admin'), async (req, res) => {
  const b = req.body || {};
  if (b.bookingFee !== undefined) {
    const fee = Number(b.bookingFee);
    if (!Number.isFinite(fee) || fee < 0 || fee > 500) return res.status(400).json({ error: 'Booking fee must be from K0 to K500' });
    await writeSetting('bookingFee', Math.round(fee * 100) / 100);
    await audit(req, 'Changed booking fee', '', `now ${K(fee)}`);
  }
  if (b.ussd) {
    const cur = await getUssdRaw();
    const next = { note: str(b.ussd.note, 400) || DEFAULT_USSD.note, networks: {} };
    for (const n of NETWORKS) {
      const x = b.ussd.networks?.[n.key] || {};
      next.networks[n.key] = { number: str(x.number, 30).replace(/[^\d+ ]/g, ''), name: str(x.name, 60), steps: str(x.steps, 800) || cur.networks[n.key].steps };
    }
    await writeSetting('ussd', next);
    await audit(req, 'Changed USSD payment details');
  }
  if (b.gatewayFeePct !== undefined) {
    const p = Number(b.gatewayFeePct);
    if (!Number.isFinite(p) || p < 0 || p > 20) return res.status(400).json({ error: 'Gateway fee must be from 0% to 20%' });
    await writeSetting('gatewayFeePct', p);
  }
  if (b.gatewayPayer === 'client' || b.gatewayPayer === 'qcz') {
    await writeSetting('gatewayPayer', b.gatewayPayer);
    await audit(req, 'Changed who pays the gateway fee', '', b.gatewayPayer === 'client' ? 'client' : 'QCZ');
  }
  if (b.contact) {
    const c = b.contact;
    const phones = (Array.isArray(c.phones) ? c.phones : []).slice(0, 10).map((x, i) => ({
      id: str(x.id, 20) || `p${Date.now().toString(36)}${i}`, label: str(x.label, 40), number: str(x.number, 30).replace(/[^\d+ ]/g, ''), call: x.call !== false, whatsapp: x.whatsapp !== false,
    })).filter((x) => x.number.replace(/\D/g, '').length >= 9);
    const email = str(c.email, 120).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'That email address does not look right.' });
    const momoNumber = str(c.momo?.number, 30).replace(/[^\d+ ]/g, '');
    if (momoNumber && momoNumber.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'That MoMo number does not look right. Use the full number, e.g. +260575570770.' });
    await writeSetting('contact', { phones, email, momo: { number: momoNumber, name: str(c.momo?.name, 60) } });
    await audit(req, 'Changed contact and MoMo details', '', `${phones.length} number(s), email ${email || 'none'}, MoMo ${momoNumber}`);
  }
  res.json(await settingsOut());
});

// Re-check every payment still pending with Flutterwave now (also runs by itself every minute)
router.post('/admin/payments/recheck', auth, only(...SENIOR), async (req, res) => {
  const r = await reconcilePending({ limit: 50, minAgeMs: 0 });
  const stuck = await Transaction.countDocuments({ status: 'pending', createdAt: { $gt: new Date(Date.now() - 3 * 864e5) } });
  await audit(req, 'Re-checked pending payments', '', `${r.completed} completed, ${stuck} still waiting`);
  res.json({ ...r, stillPending: stuck, message: r.completed ? `${r.completed} payment(s) were confirmed and added.` : stuck ? `${stuck} payment(s) are still waiting for the customer to finish paying.` : 'No pending payments.' });
});

// Reset Money to zero (Top-Level Admin). Starts counting afresh from now. Optionally also clears test wallets and credits.
router.post('/admin/money/reset', auth, only('admin'), async (req, res) => {
  if (String(req.body?.confirm || '').trim().toUpperCase() !== 'RESET') return res.status(400).json({ error: 'Type RESET to confirm.' });
  let wallets = 0; let credits = 0;
  if (req.body?.clearBalances === true) {
    const provs = await Provider.find({ $or: [{ walletBalance: { $ne: 0 } }, { bundleLeads: { $ne: 0 } }] }).select('_id');
    for (const p of provs) { wallets++; await Provider.updateOne({ _id: p._id }, { walletBalance: 0, bundleLeads: 0 }); }
    credits = (await ClientCredit.updateMany({ balance: { $ne: 0 } }, { balance: 0 })).modifiedCount || 0;
  }
  await writeSetting('moneyBaseline', new Date().toISOString());
  await audit(req, 'Reset Money to zero', '', `from now on${req.body?.clearBalances ? `; cleared ${wallets} provider wallet(s) and ${credits} client credit(s)` : '; wallets and credits kept'}`);
  res.json({ ok: true, wallets, credits, message: 'Money has been reset to zero. New activity is counted from now.' });
});

// ---------- staff shifts (login / logout tracker)
router.get('/admin/shifts', auth, only(...SENIOR), async (req, res) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : null;
  const find = date ? { loginAt: { $gte: dayStart(date), $lt: new Date(+dayStart(date) + 864e5) } } : {};
  const list = await Shift.find(find).sort('-loginAt').limit(300).lean();
  const now = Date.now();
  res.json(list.map((x) => {
    const expiredAt = new Date(+x.loginAt + 12 * 36e5);
    const ended = x.logoutAt || (expiredAt.getTime() < now ? expiredAt : null);
    return { id: x._id, name: x.name, role: x.role, loginAt: x.loginAt, logoutAt: ended, how: x.logoutAt ? 'Signed out' : ended ? 'Session expired (no sign-out)' : 'Still signed in', minutes: Math.round(((ended ? +ended : now) - +x.loginAt) / 60000) };
  }));
});

// ---------- completing a job and following up low ratings
router.post('/admin/requests/:id/complete', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findOneAndUpdate({ _id: req.params.id, status: 'matched' }, { status: 'closed', completedAt: new Date() }, { new: true }));
  if (!r) return res.status(404).json({ error: 'Only a matched job can be marked completed.' });
  await audit(req, 'Completed job', r.fullName, r.service);
  res.json({ ok: true });
});
router.post('/admin/requests/:id/rating-followup', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findOneAndUpdate({ _id: req.params.id, 'rating.stars': { $exists: true } }, { 'rating.followedUp': true }, { new: true }));
  if (!r) return res.status(404).json({ error: 'Not found' });
  await audit(req, 'Followed up low rating', r.fullName, `${r.rating.stars} stars`);
  res.json({ ok: true });
});

// ---------- manual (USSD) booking payments: staff match the mobile-money SMS to the request, then confirm
router.get('/admin/manual-payments', auth, only(...SENIOR), async (_req, res) => {
  const list = await Request.find({ status: 'awaiting_payment', payMethod: 'ussd' }).sort('-createdAt').limit(200).lean();
  res.json(list.map((r) => ({ _id: r._id, code: reqCode(r), fullName: r.fullName, phone: r.phone, service: r.service, city: r.city, amount: r.bookingFee, createdAt: r.createdAt })));
});
router.post('/admin/requests/:id/confirm-manual', auth, only(...SENIOR), async (req, res) => {
  const ref = str(req.body?.reference, 60);
  if (!ref) return res.status(400).json({ error: 'Type the mobile-money transaction ID or SMS reference so the payment can be traced.' });
  const r = validId(req.params.id) && (await Request.findOneAndUpdate({ _id: req.params.id, status: 'awaiting_payment', payMethod: 'ussd' }, { status: 'new', bookingStatus: 'paid', submittedAt: new Date() }, { new: true }));
  if (!r) return res.status(404).json({ error: 'Not found, or already confirmed.' });
  await Payment.create({ kind: 'booking', amount: r.bookingFee, request: r._id, txRef: ref, method: 'ussd', note: `Booking fee by USSD (${reqCode(r)})` });
  await audit(req, 'Confirmed USSD booking payment', r.fullName, `${reqCode(r)} ref ${ref}`);
  announceRequest(r);
  res.json({ ok: true });
});

// ---------- two-person approvals
async function execute(a) {
  const p = a.payload || {};
  if (a.type === 'wallet_adjust') {
    await adjustWallet(p.providerId, { money: p.money || 0, leads: p.leads || 0, kind: 'adjustment', note: `${a.reason} (approved by ${a.decidedBy.name})` });
    return 'Wallet adjusted.';
  }
  if (a.type === 'cash_refund') {
    const r = await Request.findOne({ _id: p.requestId, status: { $in: ['new', 'contacted'] }, bookingStatus: { $in: ['paid', 'credit'] }, creditIssued: { $ne: true } });
    if (!r) throw httpError(409, 'That request is no longer eligible for a refund (matched, already credited or refunded).');
    r.status = 'closed'; r.bookingStatus = 'refunded'; r.creditIssued = true; r.unmatchedReason = 'Cash refund approved'; await r.save();
    await Payment.create({ kind: 'cash_refund', amount: r.bookingFee, request: r._id, note: `Refund to ${r.phone} (${a.reason})` });
    return `Now send ${K(r.bookingFee)} by Mobile Money to ${r.phone} and keep the transaction SMS.`;
  }
  if (a.type === 'sweep') {
    const t = await treasuryNumbers();
    if (p.amount > t.safeSweep + 0.001) throw httpError(409, `Only ${K(t.safeSweep)} is safe to move right now.`);
    await TreasuryEntry.create({ kind: 'sweep', amount: p.amount, note: a.reason, by: a.requestedBy });
    return `Record kept. Now move ${K(p.amount)} to the operating account.`;
  }
  throw httpError(400, 'Unknown approval type');
}

router.get('/admin/approvals', auth, only(...SENIOR), async (req, res) => {
  const q = req.query.status === 'all' ? {} : { status: 'pending' };
  res.json(await Approval.find(q).sort('-createdAt').limit(100));
});
async function decide(req, res, status) {
  const a = validId(req.params.id) && (await Approval.findOne({ _id: req.params.id, status: 'pending' }));
  if (!a) return res.status(404).json({ error: 'Not found, or already decided.' });
  if (!req.staff.id) return res.status(403).json({ error: 'Sign in with your own staff login to approve.' });
  if (String(a.requestedBy?.id) === String(req.staff.id)) return res.status(403).json({ error: 'A different person must approve this. You cannot approve your own request.' });
  a.status = status; a.decidedBy = who(req); a.decidedAt = new Date(); a.decisionNote = str(req.body?.note, 300);
  let message = 'Rejected.';
  if (status === 'approved') {
    try { message = await execute(a); } catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
  }
  await a.save();
  await audit(req, status === 'approved' ? 'Approved' : 'Rejected', a.summary, `requested by ${a.requestedBy?.name}; reason: ${a.reason}`);
  res.json({ ok: true, message });
}
router.post('/admin/approvals/:id/approve', auth, only(...SENIOR), (req, res) => decide(req, res, 'approved'));
router.post('/admin/approvals/:id/reject', auth, only(...SENIOR), (req, res) => decide(req, res, 'rejected'));

// K5 cash refund for an unmatched client. The request is only checked here; money moves after a second person approves.
router.post('/admin/requests/:id/refund', auth, only(...SENIOR), async (req, res) => {
  const reason = str(req.body?.reason, 300);
  if (reason.length < 5) return res.status(400).json({ error: 'Write a short reason for the refund (for the audit log).' });
  const r = validId(req.params.id) && (await Request.findOne({ _id: req.params.id, status: { $in: ['new', 'contacted'] } }));
  if (!r) return res.status(404).json({ error: 'Only an unmatched request that no provider was dispatched to can be refunded.' });
  if (!['paid', 'credit'].includes(r.bookingStatus) || r.creditIssued) return res.status(409).json({ error: 'No booking fee is available to refund on this request (not paid, waived, or already credited).' });
  if (r.payMethod === 'ussd' && r.bookingStatus !== 'paid') return res.status(409).json({ error: 'Payment was not confirmed.' });
  if (Date.now() - +new Date(r.submittedAt || r.createdAt) > 7 * 864e5) return res.status(409).json({ error: 'The 7-day refund window has passed. Offer the K5 credit instead.' });
  if (await Approval.findOne({ type: 'cash_refund', 'payload.requestId': String(r._id), status: 'pending' })) return res.status(409).json({ error: 'A refund for this request is already waiting for approval.' });
  const a = await Approval.create({ type: 'cash_refund', summary: `Refund ${K(r.bookingFee)} to ${r.fullName} (${r.phone}), ${r.service}`, reason, payload: { requestId: String(r._id) }, requestedBy: who(req) });
  await audit(req, 'Requested K5 refund', r.fullName, reason);
  res.status(202).json({ pending: true, approval: a._id, message: 'Refund requested. A different Top-Level Admin or the Operations Manager must approve it before it counts.' });
});

// ---------- Needs Attention
router.get('/admin/attention', auth, async (req, res) => {
  const senior = SENIOR.includes(req.staff.role);
  const reqs = await Request.find({ status: { $in: ['new', 'contacted', 'matched', 'closed'] } }).sort('-createdAt').limit(400).lean();
  const items = [];
  const cards = { new: 0, overdue: 0, kyc: 0, matched: 0, lowRatings: 0, payments: 0, approvals: 0 };
  for (const r of reqs) {
    const base = { id: r._id, code: reqCode(r), title: `${r.service}`, sub: `${r.fullName} · ${r.city || ''} ${r.area || ''}`.trim(), at: r.submittedAt || r.createdAt, phone: r.phone };
    if (['new', 'contacted'].includes(r.status)) {
      if (isOverdue(r, SLA_MINUTES)) { cards.overdue++; items.push({ ...base, type: 'overdue' }); }
      else if (r.status === 'new') { cards.new++; items.push({ ...base, type: 'new' }); }
    } else if (r.status === 'matched') { cards.matched++; items.push({ ...base, type: 'matched' }); }
    if (r.rating?.stars && r.rating.stars <= 2 && !r.rating.followedUp) { cards.lowRatings++; items.push({ ...base, type: 'lowrating', sub: `${r.rating.stars}★ from ${r.fullName}${r.rating.comment ? `: “${r.rating.comment}”` : ''}` }); }
  }
  if (senior) {
    const [pend, manual, appr] = await Promise.all([
      Provider.find({ status: 'pending' }).select('fullName businessName category services createdAt').sort('-createdAt').limit(100).lean(),
      Request.find({ status: 'awaiting_payment', payMethod: 'ussd' }).sort('-createdAt').limit(100).lean(),
      Approval.find({ status: 'pending' }).sort('-createdAt').limit(50).lean(),
    ]);
    for (const p of pend) { cards.kyc++; items.push({ type: 'kyc', id: p._id, title: `Provider: ${p.businessName || p.fullName}`, sub: `${p.category} · pending documents & ID review`, at: p.createdAt }); }
    for (const r of manual) { cards.payments++; items.push({ type: 'payment', id: r._id, code: reqCode(r), title: `Confirm USSD payment ${reqCode(r)}`, sub: `${r.fullName} · ${r.phone} · ${K(r.bookingFee)}`, at: r.createdAt }); }
    for (const a of appr) { cards.approvals++; items.push({ type: 'approval', id: a._id, title: 'Approval needed', sub: `${a.summary} (asked by ${a.requestedBy?.name})`, at: a.createdAt, mine: String(a.requestedBy?.id) === String(req.staff.id) }); }
  }
  const order = { overdue: 0, approval: 1, payment: 2, new: 3, lowrating: 4, kyc: 5, matched: 6 };
  items.sort((a, b) => order[a.type] - order[b.type] || +new Date(b.at) - +new Date(a.at));
  res.json({ cards, items: items.slice(0, 200), slaMinutes: SLA_MINUTES });
});

// ---------- Home: performance & insights
router.get('/admin/performance', auth, async (req, res) => {
  const r = range(req.query.period, req.query.date);
  const [completed, top] = await Promise.all([
    Request.countDocuments({ status: 'closed', matchedProvider: { $ne: null }, ...withinPlain(r, 'completedAt') }),
    Request.aggregate([{ $match: { status: { $ne: 'awaiting_payment' }, ...withinPlain(r) } }, { $group: { _id: '$category', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }]),
  ]);
  const out = { label: r.label, completed, topService: top[0]?._id || null, topCount: top[0]?.n || 0 };
  if (SENIOR.includes(req.staff.role)) {
    const rows = await Payment.aggregate([{ $match: { kind: { $in: ['booking', 'topup', 'plan'] }, ...within(r) } }, { $group: { _id: null, t: { $sum: '$amount' } } }]);
    out.totalReceived = rows[0]?.t || 0;
  }
  res.json(out);
});

// ---------- Money & Ledger
async function periodMoney(r) {
  const [rows, fees, pct] = await Promise.all([
    Payment.aggregate([{ $match: within(r) }, { $group: { _id: { k: '$kind', m: '$method' }, amount: { $sum: '$amount' }, n: { $sum: 1 } } }]),
    Payment.aggregate([{ $match: { ...within(r), method: 'flutterwave', kind: { $in: ['booking', 'topup', 'plan'] } } }, { $group: { _id: '$feePaidBy', fee: { $sum: '$gatewayFee' }, gross: { $sum: '$amount' } } }]),
    getGatewayPct(),
  ]);
  const sum = (k, m) => rows.filter((x) => x._id.k === k && (!m || x._id.m === m)).reduce((s, x) => s + x.amount, 0);
  const bookingGross = sum('booking');
  const bookingFeesEarned = bookingGross - sum('credit_issued') + sum('credit_used') - sum('cash_refund');
  const leadFeesEarned = sum('lead') - sum('refund');
  const topupOnly = sum('topup'); const bundles = sum('plan');
  const onlineIn = ['booking', 'topup', 'plan'].reduce((s, k) => s + sum(k, 'flutterwave'), 0);
  // Gateway fees: the real figure where we recorded it; an estimate (percent) for older online payments with no record
  const f = (who) => fees.find((x) => x._id === who) || { fee: 0, gross: 0 };
  const unrecorded = fees.filter((x) => !x._id).reduce((n, x) => n + x.gross, 0);
  const gatewayFeesQcz = Math.round((f('qcz').fee + (unrecorded * pct) / 100) * 100) / 100; // fees QCZ itself had to carry
  const gatewayFeesClients = Math.round(f('client').fee * 100) / 100; // paid by clients on top, passes straight through
  return { bookingGross, bookingFeesEarned, leadFeesEarned, topups: topupOnly + bundles, topupOnly, bundles, onlineIn, cashRefunds: sum('cash_refund'), creditsIssued: sum('credit_issued'), creditsUsed: sum('credit_used'), gatewayFees: gatewayFeesQcz, gatewayFeesClients, count: rows.reduce((n, x) => n + x.n, 0) };
}
// The 3-step "Show math" for one period. Everything comes from the same period, so the steps always add up.
function flowOf(m) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const cashIn = { bookingFees: m.bookingGross, topups: m.topupOnly, bundles: m.bundles }; cashIn.total = r2(cashIn.bookingFees + cashIn.topups + cashIn.bundles);
  const out = { providerFloat: r2(m.topups - m.leadFeesEarned), clientCredits: r2(m.creditsIssued - m.creditsUsed), cashRefunds: m.cashRefunds, gatewayFees: m.gatewayFees }; out.total = r2(out.providerFloat + out.clientCredits + out.cashRefunds + out.gatewayFees);
  const net = { bookingFees: r2(m.bookingFeesEarned), leadAndBundle: r2(m.leadFeesEarned), gatewayFees: m.gatewayFees }; net.total = r2(net.bookingFees + net.leadAndBundle - net.gatewayFees);
  return { cashIn, out, net, gatewayFeesPaidByClients: m.gatewayFeesClients };
}
async function balances() {
  const [held, credits] = await Promise.all([
    Provider.aggregate([{ $group: { _id: null, t: { $sum: '$walletBalance' }, l: { $sum: '$bundleLeads' } } }]).then((r) => r[0] || { t: 0, l: 0 }),
    ClientCredit.aggregate([{ $group: { _id: null, t: { $sum: '$balance' } } }]).then((r) => r[0]?.t || 0),
  ]);
  return { walletsHeld: held.t, bundleLeadsLeft: held.l, creditsOwed: credits };
}
router.get('/admin/money', auth, only(...SENIOR), async (req, res) => {
  const r = range(req.query.period, req.query.date);
  const [m, bal] = await Promise.all([periodMoney(r), balances()]);
  const tx = await Payment.find(within(r)).sort('-createdAt').limit(200).populate('provider', 'fullName businessName').populate('request', 'fullName service city').lean();
  const label = { booking: 'Booking fee', topup: 'Provider top-up', plan: 'Bundle bought', lead: 'Lead fee (wallet)', refund: 'Lead refunded', adjustment: 'Wallet adjustment', forfeit: 'Wallet forfeited', credit_issued: 'K5 credit issued', credit_used: 'K5 credit used', cash_refund: 'Cash refund' };
  const sign = { booking: 1, topup: 1, plan: 1, credit_used: 0, cash_refund: -1, credit_issued: 0 };
  res.json({
    period: r.label, ...m, ...bal, flow: flowOf(m), gatewayPayer: await getGatewayPayer(), since: BASE,
    transactions: tx.map((t) => ({ id: t._id, at: t.createdAt, kind: t.kind, label: label[t.kind] || t.kind, amount: t.amount, direction: sign[t.kind] ?? (t.walletDelta >= 0 ? 1 : -1), method: t.method, who: t.provider ? (t.provider.businessName || t.provider.fullName) : t.request ? t.request.fullName : '', detail: t.note || t.request?.service || '' })),
  });
});

// ---------- Treasury & Escrow (admins and the manager only)
async function treasuryNumbers() {
  const [all, bal, pct, sweeps] = await Promise.all([periodMoney({}), balances(), getGatewayPct(), TreasuryEntry.aggregate([{ $match: { kind: 'sweep', ...(BASE ? { createdAt: { $gte: BASE } } : {}) } }, { $group: { _id: null, t: { $sum: '$amount' } } }])]);
  const cashIn = all.topups + all.bookingGross;
  const gatewayFees = all.gatewayFees;
  const swept = sweeps[0]?.t || 0;
  const expectedCash = Math.round((cashIn - gatewayFees - all.cashRefunds - swept) * 100) / 100;
  const locked = bal.walletsHeld + bal.creditsOwed;
  return { all, bal, pct, cashIn, gatewayFees, swept, expectedCash, locked, safeSweep: Math.max(0, Math.round((expectedCash - locked) * 100) / 100) };
}
router.get('/admin/treasury', auth, only(...SENIOR), async (req, res) => {
  const t = await treasuryNumbers();
  const day = range('day', req.query.date); const mon = range('month', req.query.date);
  const [d, m, last, recent] = await Promise.all([periodMoney(day), periodMoney(mon), TreasuryEntry.findOne({ kind: 'reconcile', ...(BASE ? { createdAt: { $gte: BASE } } : {}) }).sort('-createdAt').lean(), TreasuryEntry.find(BASE ? { createdAt: { $gte: BASE } } : {}).sort('-createdAt').limit(15).lean()]);
  const earned = (x) => x.bookingFeesEarned + x.leadFeesEarned;
  const fee = (x) => x.gatewayFees;
  res.json({
    gatewayFeePct: t.pct,
    day: { label: day.label, gross: earned(d), gatewayFees: fee(d), net: Math.round((earned(d) - fee(d)) * 100) / 100, bookingFees: d.bookingFeesEarned, leadFees: d.leadFeesEarned, topups: d.topups },
    month: { label: mon.label, gross: earned(m) },
    allTime: { gross: earned(t.all), bookings: await Request.countDocuments({ bookingStatus: { $in: ['paid', 'credit', 'refunded'] } }) },
    locked: { total: t.locked, walletsHeld: t.bal.walletsHeld, creditsOwed: t.bal.creditsOwed, bundleLeadsLeft: t.bal.bundleLeadsLeft },
    reconciliation: { expectedCash: t.expectedCash, safeSweep: t.safeSweep, swept: t.swept, gatewayFees: t.gatewayFees, cashRefunds: t.all.cashRefunds, last },
    recent,
  });
});
router.post('/admin/treasury/reconcile', auth, only(...SENIOR), async (req, res) => {
  const actual = Number(req.body?.actual);
  if (!Number.isFinite(actual) || actual < 0) return res.status(400).json({ error: 'Enter the total you counted in the bank and mobile-money wallets (kwacha).' });
  const t = await treasuryNumbers();
  const e = await TreasuryEntry.create({ kind: 'reconcile', amount: actual, expected: t.expectedCash, note: str(req.body?.note, 300), by: who(req) });
  await audit(req, 'Cash reconciliation', '', `counted ${K(actual)}, ledger ${K(t.expectedCash)}, variance ${K(actual - t.expectedCash)}`);
  res.json(e);
});
router.post('/admin/treasury/sweep', auth, only(...SENIOR), async (req, res) => {
  const amount = Number(req.body?.amount); const reason = str(req.body?.reason, 300);
  const t = await treasuryNumbers();
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Enter the amount to move to the operating account.' });
  if (amount > t.safeSweep) return res.status(409).json({ error: `Only ${K(t.safeSweep)} is safe to move. The rest is held for providers and clients.` });
  if (reason.length < 5) return res.status(400).json({ error: 'Write a short reason (for the audit log).' });
  const a = await Approval.create({ type: 'sweep', summary: `Move ${K(amount)} of earned fees to the operating account`, reason, payload: { amount }, requestedBy: who(req) });
  await audit(req, 'Requested sweep', '', `${K(amount)}: ${reason}`);
  res.status(202).json({ pending: true, approval: a._id, message: 'Sweep requested. A different Top-Level Admin or the Operations Manager must approve it.' });
});

export default router;
