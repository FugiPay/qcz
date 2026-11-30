import { Router } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Provider from '../models/Provider.js';
import Request from '../models/Request.js';
import Payment from '../models/Payment.js';
import Transaction from '../models/Transaction.js';
import { startSubscriptionPayment, startConnectionPayment, settle } from '../services/payments.js';
import {
  CATEGORIES, CATEGORY_IDS, SERVICES_BY_CATEGORY, ALL_SERVICES, categoryOf,
  WHEN, BUDGETS, STATUSES, PROVIDER_STATUSES, TIERS, TIER_IDS, CITIES, tierRank, SUBSCRIPTION_MONTHS, BILLING,
} from '../meta.js';

const router = Router();
const submitLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

const clean = (p) => String(p || '').replace(/\s|-/g, '');
const phoneOk = (p) => /^(\+?260|0)\d{9}$/.test(clean(p));
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const validId = (id) => mongoose.isValidObjectId(id);
const subscriptionActive = (p) => !!p.paidUntil && p.paidUntil > new Date();

function auth(req, res, next) {
  try {
    jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

const populateRequest = (q) => q.populate('requestedProvider matchedProvider', 'fullName businessName phone paidUntil plan');

router.get('/meta', (_req, res) =>
  res.json({ categories: CATEGORIES, when: WHEN, budgets: BUDGETS, statuses: STATUSES, providerStatuses: PROVIDER_STATUSES, cities: CITIES, tiers: TIERS, months: SUBSCRIPTION_MONTHS, billing: BILLING })
);

// ---- Public directory: verified providers only. No phone numbers or NRC: clients are connected through QCZ. ----
router.get('/providers', async (req, res) => {
  const filter = { status: 'verified' };
  if (CATEGORY_IDS.includes(req.query.category)) filter.category = req.query.category;
  if (ALL_SERVICES.includes(req.query.service)) filter.services = req.query.service;
  if (CITIES.includes(req.query.city)) filter.city = req.query.city;
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) {
    const re = new RegExp(esc(q), 'i');
    filter.$or = [{ fullName: re }, { businessName: re }, { city: re }, { area: re }, { details: re }];
  }
  const list = await Provider.find(filter)
    .select('fullName businessName category services city area details experienceYears plan paidUntil')
    .limit(300)
    .lean();
  const now = new Date();
  // Higher tiers (with an active subscription) rank first. The paid-until date itself is never exposed.
  const out = list.map(({ _id, plan, paidUntil, ...p }) => ({ id: _id, ...p, tier: paidUntil && paidUntil > now ? plan : undefined }));
  out.sort((a, b) => tierRank(b.tier) - tierRank(a.tier) || (b.experienceYears || 0) - (a.experienceYears || 0));
  res.json(out);
});

// ---- Client asks to be connected ----
router.post('/requests', submitLimiter, async (req, res) => {
  const b = req.body || {};
  const errors = {};
  if (!b.fullName?.trim()) errors.fullName = 'Enter your full name';
  if (!phoneOk(b.phone)) errors.phone = 'Enter a valid Zambian phone number, e.g. 0976392848';
  if (!CITIES.includes(b.city)) errors.city = 'Choose your city or town';
  if (!b.area?.trim()) errors.area = 'Enter your area or neighbourhood';
  if (!ALL_SERVICES.includes(b.service)) errors.service = 'Choose a service';
  if (!b.description?.trim()) errors.description = 'Describe what you need in a few words';
  if (!WHEN.includes(b.when)) errors.when = 'Tell us when you need it';
  if (b.budget && !BUDGETS.includes(b.budget)) errors.budget = 'Invalid budget';
  let requestedProvider;
  if (b.providerId) {
    const prov = validId(b.providerId) && (await Provider.findOne({ _id: b.providerId, status: 'verified' }).select('services'));
    if (!prov) errors.providerId = 'That provider is no longer available. Please choose another or continue without one.';
    else if (!prov.services.includes(b.service)) errors.service = 'This provider does not offer that service';
    else requestedProvider = prov._id;
  }
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const doc = await Request.create({
    requestedProvider, category: categoryOf(b.service),
    fullName: b.fullName, phone: clean(b.phone), city: b.city, area: b.area, landmark: b.landmark,
    service: b.service, description: b.description, when: b.when, budget: b.budget || undefined,
  });
  res.status(201).json({ id: doc._id, message: 'Request received. We will call you to confirm and connect you within 30 minutes during working hours.' });
});

// ---- Provider joins ----
router.post('/providers', submitLimiter, async (req, res) => {
  const b = req.body || {};
  const errors = {};
  if (!b.fullName?.trim()) errors.fullName = 'Enter your full name';
  if (!CATEGORY_IDS.includes(b.category)) errors.category = 'Choose a category';
  const allowed = SERVICES_BY_CATEGORY[b.category] || [];
  if (!Array.isArray(b.services) || !b.services.length || !b.services.every((s) => allowed.includes(s))) errors.services = 'Choose at least one service';
  if (!b.nrc?.trim()) errors.nrc = 'NRC number is required for verification';
  if (!phoneOk(b.phone)) errors.phone = 'Enter a valid WhatsApp number';
  if (b.altPhone && !phoneOk(b.altPhone)) errors.altPhone = 'Invalid phone number';
  if (!CITIES.includes(b.city)) errors.city = 'Choose the city or town you are based in';
  if (!b.area?.trim()) errors.area = 'Tell us your area or neighbourhood';
  if (b.agreedToTerms !== true) errors.agreedToTerms = 'You must accept that QCZ is a connector, not an employer';
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const doc = await Provider.create({
    fullName: b.fullName, businessName: b.businessName, category: b.category, nrc: b.nrc, phone: clean(b.phone),
    altPhone: b.altPhone ? clean(b.altPhone) : undefined, city: b.city, area: b.area, services: b.services, details: b.details,
    experienceYears: b.experienceYears ? Number(b.experienceYears) : undefined, momoNumber: b.momoNumber, agreedToTerms: true,
  });
  res.status(201).json({ id: doc._id, message: 'Thanks for joining. We will contact you to verify your details.' });
});

// ---- Admin ----
router.post('/admin/login', loginLimiter, (req, res) => {
  if (!process.env.ADMIN_PASSWORD || req.body?.password !== process.env.ADMIN_PASSWORD) return res.status(401).json({ error: 'Wrong password' });
  res.json({ token: jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '12h' }) });
});

router.get('/admin/requests', auth, async (_req, res) => res.json(await populateRequest(Request.find().sort('-createdAt').limit(1000))));
router.get('/admin/providers', auth, async (_req, res) => res.json(await Provider.find().select('+nrc').sort('-createdAt').limit(1000)));

router.get('/admin/summary', auth, async (_req, res) => {
  const sum = async (match) => (await Payment.aggregate([{ $match: match }, { $group: { _id: null, t: { $sum: '$amount' } } }]))[0]?.t || 0;
  const [connectionFees, subscriptions, feesDue, activeSubscriptions] = await Promise.all([
    sum({ kind: 'connection' }),
    sum({ kind: 'subscription' }),
    Request.aggregate([{ $match: { feeStatus: 'due' } }, { $group: { _id: null, t: { $sum: '$connectionFee' } } }]).then((r) => r[0]?.t || 0),
    Provider.countDocuments({ paidUntil: { $gt: new Date() } }),
  ]);
  res.json({ connectionFees, subscriptions, feesDue, activeSubscriptions });
});

router.patch('/admin/requests/:id', auth, async (req, res) => {
  const upd = {};
  if (STATUSES.includes(req.body.status)) {
    if (req.body.status === 'matched') return res.status(400).json({ error: 'Use the Match action to connect a provider' });
    upd.status = req.body.status;
  }
  if (typeof req.body.notes === 'string') upd.notes = req.body.notes.slice(0, 1000);
  if (CITIES.includes(req.body.city)) upd.city = req.body.city;
  const doc = validId(req.params.id) && (await populateRequest(Request.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'matched' } }, upd, { new: true })));
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found, or already matched. Unmatch it first to change the status.' });
});

// Connect a client to a provider. The client then owes the connection fee.
router.post('/admin/requests/:id/match', auth, async (req, res) => {
  const { providerId, override } = req.body || {};
  if (!validId(req.params.id) || !validId(providerId)) return res.status(400).json({ error: 'Invalid request or provider' });
  const r = await Request.findById(req.params.id);
  if (!r) return res.status(404).json({ error: 'Request not found' });
  if (r.status === 'matched') return res.status(400).json({ error: 'Already matched. Unmatch first.' });
  const p = await Provider.findOne({ _id: providerId, status: 'verified' });
  if (!p) return res.status(400).json({ error: 'Choose a verified provider' });
  if (!p.services.includes(r.service)) return res.status(400).json({ error: 'That provider does not offer this service' });
  if (r.category !== 'transport' && r.city && p.city && r.city !== p.city && !override)
    return res.status(409).json({ code: 'CITY_MISMATCH', error: `${p.businessName || p.fullName} is in ${p.city} but the client is in ${r.city}.` });
  if (!subscriptionActive(p) && !override)
    return res.status(409).json({ code: 'SUBSCRIPTION_INACTIVE', error: `${p.businessName || p.fullName} has no active subscription.` });
  r.set({ status: 'matched', matchedProvider: p._id, connectionFee: BILLING.connectionFee, feeStatus: 'due' });
  await r.save();
  res.json(await populateRequest(Request.findById(r._id)));
});

router.post('/admin/requests/:id/unmatch', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findById(req.params.id));
  if (!r || r.status !== 'matched') return res.status(400).json({ error: 'This request is not matched' });
  if (r.feeStatus === 'paid') return res.status(400).json({ error: 'The connection fee has already been paid. Close the request instead.' });
  r.set({ status: 'contacted', matchedProvider: undefined, connectionFee: 0, feeStatus: 'none' });
  await r.save();
  res.json(await populateRequest(Request.findById(r._id)));
});

router.post('/admin/requests/:id/fee-paid', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findById(req.params.id));
  if (!r || r.status !== 'matched' || r.feeStatus !== 'due') return res.status(400).json({ error: 'No connection fee is due on this request' });
  const amount = Number(req.body?.amount ?? r.connectionFee);
  if (!(amount >= 0)) return res.status(400).json({ error: 'Invalid amount' });
  await Payment.create({ kind: 'connection', amount, request: r._id, provider: r.matchedProvider, note: String(req.body?.note || '').slice(0, 300) });
  r.feeStatus = 'paid';
  await r.save();
  res.json(await populateRequest(Request.findById(r._id)));
});

router.patch('/admin/providers/:id', auth, async (req, res) => {
  const upd = {};
  if (PROVIDER_STATUSES.includes(req.body.status)) upd.status = req.body.status;
  if (typeof req.body.notes === 'string') upd.notes = req.body.notes.slice(0, 1000);
  if (CITIES.includes(req.body.city)) upd.city = req.body.city;
  const doc = validId(req.params.id) && (await Provider.findByIdAndUpdate(req.params.id, upd, { new: true }).select('+nrc'));
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
});

// Record a subscription payment: extends paidUntil by N months (from today, or from the current end date if still active).
router.post('/admin/providers/:id/subscription', auth, async (req, res) => {
  const { plan, months, amount, note } = req.body || {};
  const m = Number(months);
  const amt = Number(amount);
  if (!TIER_IDS.includes(plan)) return res.status(400).json({ error: 'Choose a tier' });
  if (!Number.isInteger(m) || m < 1 || m > 24) return res.status(400).json({ error: 'Months must be between 1 and 24' });
  if (!(amt >= 0)) return res.status(400).json({ error: 'Enter the amount received' });
  const p = validId(req.params.id) && (await Provider.findById(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  const start = subscriptionActive(p) ? new Date(p.paidUntil) : new Date();
  start.setMonth(start.getMonth() + m);
  p.set({ plan, paidUntil: start });
  await p.save();
  await Payment.create({ kind: 'subscription', amount: amt, provider: p._id, plan, months: m, note: String(note || '').slice(0, 300) });
  res.json(await Provider.findById(p._id).select('+nrc'));
});

router.get('/admin/providers/:id/payments', auth, async (req, res) =>
  res.json(validId(req.params.id) ? await Payment.find({ provider: req.params.id }).sort('-createdAt').limit(50) : [])
);

// ---- Online payments (Flutterwave) ----
const payLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 15 });
const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60 });
const last9 = (p) => clean(p).slice(-9);

// A verified provider pays or renews their own subscription. They identify themselves by their registered phone number.
router.post('/pay/subscription', payLimiter, async (req, res) => {
  const { phone, tier, months, email } = req.body || {};
  if (!phoneOk(phone)) return res.status(400).json({ error: 'Enter the phone number you registered with' });
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email or leave it blank' });
  const re = new RegExp(`${last9(phone)}$`);
  const p = await Provider.findOne({ status: 'verified', $or: [{ phone: re }, { altPhone: re }] });
  if (!p) return res.status(404).json({ error: 'We could not find a verified provider with that number. Check the number, or contact us if you have just joined.' });
  const { link, amount } = await startSubscriptionPayment(p, tier, months, email);
  res.json({ link, amount, name: p.fullName.split(' ')[0] });
});

// Admin creates a link to send to a matched client (connection fee) or to a provider (subscription).
router.post('/admin/requests/:id/pay-link', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findById(req.params.id));
  if (!r || r.status !== 'matched' || r.feeStatus !== 'due') return res.status(400).json({ error: 'No connection fee is due on this request' });
  res.json(await startConnectionPayment(r));
});
router.post('/admin/providers/:id/pay-link', auth, async (req, res) => {
  const p = validId(req.params.id) && (await Provider.findById(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json(await startSubscriptionPayment(p, req.body?.tier, req.body?.months, req.body?.email));
});

// The customer lands here (via the web app) after Flutterwave redirects them back. We verify with Flutterwave, never trust the URL.
router.get('/pay/verify', verifyLimiter, async (req, res) => {
  const { tx_ref: txRef, transaction_id: flwId, status } = req.query;
  if (!txRef) return res.status(400).json({ error: 'Missing reference' });
  const tx = flwId && status !== 'cancelled' ? await settle(String(txRef), String(flwId)) : await Transaction.findOne({ txRef: String(txRef) });
  if (!tx) return res.status(404).json({ error: 'Unknown payment reference' });
  res.json({ status: status === 'cancelled' && tx.status === 'pending' ? 'cancelled' : tx.status, purpose: tx.purpose, amount: tx.amount, tier: tx.tier, months: tx.months });
});

// Flutterwave calls this when a payment completes, even if the customer closes the page. Protected by the secret hash.
router.post('/pay/webhook', async (req, res) => {
  const secret = process.env.FLW_SECRET_HASH || '';
  const sig = String(req.get('verif-hash') || '');
  const ok = secret && sig.length === secret.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(secret));
  if (!ok) return res.status(401).end();
  const d = req.body?.data;
  if (req.body?.event === 'charge.completed' && d?.tx_ref && d?.id) {
    try { await settle(String(d.tx_ref), String(d.id)); }
    catch (e) { if (e.status !== 404) { console.error('Webhook settle failed', e.message); return res.status(500).end(); } }
  }
  res.status(200).end();
});

export default router;
