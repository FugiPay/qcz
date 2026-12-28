import { Router } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Provider from '../models/Provider.js';
import Request from '../models/Request.js';
import Payment from '../models/Payment.js';
import Transaction from '../models/Transaction.js';
import ServiceLine from '../models/ServiceLine.js';
import Town from '../models/Town.js';
import ClientCredit from '../models/ClientCredit.js';
import KycFile from '../models/KycFile.js';
import WorkPhoto from '../models/WorkPhoto.js';
import Approval from '../models/Approval.js';
import { BILLING, STATUSES, PROVIDER_STATUSES, MOMO_NETWORKS, KYC_SLOTS, TOWN_STATUSES, SLA_MINUTES } from '../meta.js';
import { TERMS } from '../terms.js';
import Staff, { STAFF_ROLES } from '../models/Staff.js';
import Shift from '../models/Shift.js';
import AuditLog from '../models/AuditLog.js';
import Setting from '../models/Setting.js';
import BannedNrc from '../models/BannedNrc.js';
import { isOverdue } from '../hours.js';
import { hashPassword, checkPassword, audit, normNrc, canManage } from '../services/staff.js';
import { clientIp } from '../services/ip.js';
import { createResetLink, findReset, useReset, RESET_MINUTES } from '../services/reset.js';
import { sendMailTo } from '../services/notify.js';
import { getLines, getTowns, townNames, publicLine, leadCost, walletMinFor, findSub } from '../services/lines.js';
import { chargeLead, refundLead, adjustWallet, canAfford, isAvailable } from '../services/billing.js';
import { startBookingPayment, startTopupPayment, startPlanPayment, settle, paymentsReady } from '../services/payments.js';
import { announceRequest, alertsConfigured } from '../services/notify.js';
import { getBookingFee, getUssd, ussdEnabled, NETWORKS, getContact, getGatewayPayer } from '../services/config.js';
import opsRouter from './ops.js';
import { reqCode, provCode } from '../services/codes.js';

const MIN_RATINGS = 3;
const RATING_TAGS = ['On time', 'Quality work', 'Fair price'];
const router = Router();
// Limits count per visitor address (see services/ip.js) and answer in plain words
const limiter = (windowMs, limit, message, extra = {}) => rateLimit({ windowMs, limit, keyGenerator: clientIp, validate: { trustProxy: false, xForwardedForHeader: false }, handler: (_q, r) => r.status(429).json({ error: message }), ...extra });
const WAIT = 'Too many tries. Please wait a few minutes and try again.';
const submitLimiter = limiter(60 * 60 * 1000, 20, WAIT);
// Only WRONG passwords count; a correct sign-in never uses up the allowance
const loginLimiter = limiter(15 * 60 * 1000, 15, 'Too many wrong sign-in attempts from this connection. Please wait 15 minutes and try again.', { skipSuccessfulRequests: true });
const emailLimiter = limiter(15 * 60 * 1000, 25, 'Too many wrong sign-in attempts for this login. Please wait 15 minutes and try again.', { skipSuccessfulRequests: true, keyGenerator: (q) => String(q.body?.email || '').toLowerCase().trim() || clientIp(q) });
const payLimiter = limiter(60 * 60 * 1000, 15, WAIT);
const verifyLimiter = limiter(15 * 60 * 1000, 60, WAIT);

const clean = (p) => String(p || '').replace(/\s|-/g, '');
const phoneOk = (p) => /^(\+?260|0)\d{9}$/.test(clean(p));
const last9 = (p) => clean(p).slice(-9);
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const validId = (id) => mongoose.isValidObjectId(id);
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const httpError = (status, message, code) => Object.assign(new Error(message), { status, code });

import { auth, only, SENIOR, isTop } from '../services/authz.js';


async function getBanner() { const d = await Setting.findOne({ key: 'banner' }).lean(); return d?.value?.on && d.value.text ? { text: d.value.text } : null; }

const populateRequest = (q) => q.populate('requestedProvider matchedProvider', 'fullName businessName phone walletBalance bundleLeads');

// ---------------------------------------------------------------- public: settings, terms
router.get('/meta', async (_req, res) => {
  const [lines, towns, fee, ussd, contact, payer] = await Promise.all([getLines(), getTowns(), getBookingFee(), getUssd(), getContact(), getGatewayPayer()]);
  res.json({
    categories: lines.map(publicLine), towns, statuses: STATUSES.filter((s) => s !== 'awaiting_payment'), providerStatuses: PROVIDER_STATUSES,
    momoNetworks: MOMO_NETWORKS, billing: { ...BILLING, bookingFee: fee }, slaMinutes: SLA_MINUTES,
    ussd: ussdEnabled(ussd) ? { note: ussd.note, networks: NETWORKS.filter((n) => ussd.networks[n.key].number).map((n) => ({ key: n.key, name: n.name, number: ussd.networks[n.key].number, accountName: ussd.networks[n.key].name, steps: ussd.networks[n.key].steps })) } : null,
    contact: { phones: contact.phones, email: contact.email, momo: contact.momo }, gatewayFeePaidBy: payer,
    paymentsReady: paymentsReady(), alertsConfigured: alertsConfigured(), banner: await getBanner(),
  });
});
// The booking fee in the Terms follows the fee set in the dashboard (K5,000 style amounts are left alone)
router.get('/terms', async (_req, res) => {
  const fee = `${BILLING.currency}${await getBookingFee()}`;
  res.json(JSON.parse(JSON.stringify(TERMS).replace(/\bK5(?![\d,])/g, fee)));
});

// ---------------------------------------------------------------- public: directory (verified and active providers; no phone numbers)
router.get('/providers', async (req, res) => {
  const filter = { status: 'verified', active: { $ne: false }, $or: [{ suspendedUntil: { $exists: false } }, { suspendedUntil: null }, { suspendedUntil: { $lt: new Date() } }] };
  const and = [];
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.service) filter.services = String(req.query.service);
  if (req.query.city) filter.city = String(req.query.city);
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) { const re = new RegExp(esc(q), 'i'); and.push({ $or: [{ fullName: re }, { businessName: re }, { city: re }, { area: re }, { details: re }] }); }
  if (and.length) filter.$and = and;
  const list = await Provider.find(filter).select('fullName businessName category services city area details experienceYears ratingCount ratingSum').sort('-experienceYears').limit(300).lean();
  const photos = await WorkPhoto.find({ provider: { $in: list.map((p) => p._id) }, approved: true }).select('_id provider').sort('createdAt').lean();
  const byProv = {};
  for (const ph of photos) (byProv[ph.provider] ||= []).push(String(ph._id));
  // a rating is shown only once there are 3 or more, so one review cannot make or break a provider
  res.json(list.map(({ _id, ratingCount, ratingSum, ...p }) => ({ id: _id, ...p, photos: (byProv[_id] || []).slice(0, 4), rating: ratingCount >= MIN_RATINGS ? { avg: Math.round((ratingSum / ratingCount) * 10) / 10, count: ratingCount } : null })));
});

// ---------------------------------------------------------------- public: client request (K5 booking fee, paid before submission)
function checkDetails(line, input = {}) {
  const errors = {}; const details = {}; let quantity = 1;
  for (const f of line.fields || []) {
    let v = input[f.key];
    v = typeof v === 'number' ? String(v) : str(v, 200);
    if (!v) { if (f.required) errors[f.key] = `${f.label}: required`; continue; }
    if (f.type === 'select' && !f.options.includes(v)) errors[f.key] = `${f.label}: choose one of the options`;
    else if (f.type === 'number' && !(Number(v) >= (f.min ?? 0) && Number(v) <= (f.max ?? 1e6))) errors[f.key] = `${f.label}: enter a number${f.max ? ` up to ${f.max}` : ''}`;
    else if (f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errors[f.key] = `${f.label}: use the date picker`;
    else if (f.type === 'datetime' && !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/.test(v)) errors[f.key] = `${f.label}: enter date and time`;
    else { details[f.key] = v; if (f.quantity) quantity = Math.min(50, Math.max(1, parseInt(v, 10) || 1)); }
  }
  return { errors, details, quantity };
}

router.post('/requests', submitLimiter, async (req, res) => {
  const b = req.body || {};
  const errors = {};
  const [lines, towns] = await Promise.all([getLines(), townNames()]);
  const line = lines.find((l) => l.key === b.category);
  if (!line) errors.category = 'Choose a service category';
  else if (!findSub(line, b.service)) errors.service = 'Choose a specific service';
  if (!b.fullName?.trim()) errors.fullName = 'Enter your full name';
  if (!phoneOk(b.phone)) errors.phone = 'Enter a valid Zambian phone number, e.g. 0976392848';
  const activeTowns = (await getTowns()).filter((t) => t.status === 'active').map((t) => t.name);
  if (!towns.includes(b.city)) errors.city = 'Choose your town or city';
  else if (!activeTowns.includes(b.city)) errors.city = `QCZ is launching soon in ${b.city}. Requests open once the town is active.`;
  if (!b.area?.trim()) errors.area = 'Enter your area or landmark';
  const quickTasks = (Array.isArray(b.quickTasks) ? b.quickTasks : []).map((t) => str(t, 90)).filter(Boolean).slice(0, 4);
  if (!b.description?.trim() && !quickTasks.length) errors.description = 'Tick a quick task or describe what you need in a few words';
  if (b.description?.trim() === '' || b.description == null) b.description = quickTasks.join('; ');
  if (b.agreedToTerms !== true) errors.agreedToTerms = 'Please tick the box to accept the Terms & Conditions';
  let d = { details: {}, quantity: 1 };
  if (line) { d = checkDetails(line, b.details); Object.assign(errors, Object.fromEntries(Object.entries(d.errors).map(([k, v]) => [`details.${k}`, v]))); }
  let requestedProvider;
  if (b.providerId && line) {
    const prov = validId(b.providerId) && (await Provider.findById(b.providerId));
    if (!prov || !isAvailable(prov)) errors.providerId = 'That provider is no longer available. Please continue without choosing one.';
    else if (!prov.services.includes(b.service)) errors.service = 'This provider does not offer that service';
    else requestedProvider = prov._id;
  }
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  const fee = await getBookingFee();
  const ussd = await getUssd();
  const wantUssd = b.payMethod === 'ussd';
  if (wantUssd && !ussdEnabled(ussd)) return res.status(400).json({ error: 'Manual USSD payment is not available right now. Please pay online or call 0976 392 848.' });
  const free = fee <= 0; // promotional weekend: no booking fee
  const credit = free ? null : await ClientCredit.findOneAndUpdate({ phone: last9(b.phone), balance: { $gte: fee } }, { $inc: { balance: -fee } });
  const unpaidOk = process.env.ALLOW_UNPAID_REQUESTS === 'true';
  if (!free && !credit && !wantUssd && !paymentsReady() && !unpaidOk) return res.status(503).json({ error: 'Online payment is not available yet. Please call or WhatsApp 0976 392 848 to place your request.' });

  const manual = !free && !credit && wantUssd;
  const doc = await Request.create({
    requestedProvider, category: line.key, fullName: b.fullName, phone: clean(b.phone), city: b.city, area: b.area, landmark: str(b.landmark),
    service: b.service, description: b.description, details: d.details, quantity: d.quantity, bookingFee: fee, quickTasks, payMethod: manual ? 'ussd' : 'online',
    status: free || credit || (!manual && !paymentsReady()) ? 'new' : 'awaiting_payment',
    bookingStatus: free ? 'waived' : credit ? 'credit' : manual ? 'pending' : paymentsReady() ? 'pending' : 'unpaid',
    ...(free || credit ? { submittedAt: new Date() } : {}),
  });
  if (free) { announceRequest(doc); return res.status(201).json({ id: doc._id, status: 'new', message: 'Request received. The booking fee is waived right now. We will call you to confirm and connect you.' }); }
  if (manual) return res.status(201).json({ id: doc._id, status: 'awaiting_payment', manual: true, reference: reqCode(doc), amount: fee, message: `Pay ${BILLING.currency}${fee} by Mobile Money using the steps below. Your request is dispatched once our team confirms the payment.` });
  if (credit) {
    await Payment.create({ kind: 'credit_used', amount: fee, request: doc._id, note: 'K5 credit applied to a new request' });
    announceRequest(doc);
    return res.status(201).json({ id: doc._id, status: 'new', message: `Request received. Your ${BILLING.currency}${fee} credit was used. We will call you to confirm and connect you.` });
  }
  if (!paymentsReady()) { announceRequest(doc); return res.status(201).json({ id: doc._id, status: 'new', message: 'Request received. We will call you to confirm and connect you.' }); }
  const { link } = await startBookingPayment(doc);
  res.status(201).json({ id: doc._id, status: 'awaiting_payment', payUrl: link, message: `Pay the ${BILLING.currency}${fee} booking fee to submit your request.` });
});

// The mobile app polls this after sending the client to pay
router.get('/requests/:id/status', verifyLimiter, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findById(req.params.id).select('status bookingStatus'));
  if (!r) return res.status(404).json({ error: 'Not found' });
  res.json({ status: r.status === 'awaiting_payment' ? 'awaiting_payment' : 'submitted' });
});

// Approved work photos only
router.get('/photos/:id', async (req, res) => {
  const ph = validId(req.params.id) && (await WorkPhoto.findOne({ _id: req.params.id, approved: true }));
  if (!ph) return res.status(404).end();
  res.set({ 'Content-Type': ph.contentType, 'Cache-Control': 'public, max-age=86400', 'Cross-Origin-Resource-Policy': 'cross-origin' }).send(ph.data);
});

// ---------------------------------------------------------------- public: post-job star rating (private link sent by staff)
async function rateTarget(token) {
  if (typeof token !== 'string' || token.length < 20) return null;
  return Request.findOne({ rateToken: token, status: { $in: ['matched', 'closed'] }, matchedProvider: { $exists: true, $ne: null } }).select('+rateToken').populate('matchedProvider', 'fullName businessName');
}
router.get('/rate/:token', verifyLimiter, async (req, res) => {
  const r = await rateTarget(req.params.token);
  if (!r) return res.status(404).json({ error: 'This rating link is not valid any more.' });
  res.json({ service: r.service, provider: r.matchedProvider.businessName || r.matchedProvider.fullName, client: r.fullName.split(' ')[0], rated: !!r.rating?.stars, tags: RATING_TAGS });
});
router.post('/rate/:token', verifyLimiter, async (req, res) => {
  const stars = Number(req.body?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: 'Choose 1 to 5 stars' });
  const r = await rateTarget(req.params.token);
  if (!r) return res.status(404).json({ error: 'This rating link is not valid any more.' });
  // one rating per job, claimed atomically
  const claimed = await Request.findOneAndUpdate({ _id: r._id, 'rating.stars': { $exists: false } }, { rating: { stars, tags: (Array.isArray(req.body?.tags) ? req.body.tags : []).filter((t) => RATING_TAGS.includes(t)), comment: str(req.body?.comment, 500), at: new Date() } });
  if (!claimed) return res.status(409).json({ error: 'Thank you, this job has already been rated.' });
  await Provider.updateOne({ _id: r.matchedProvider._id }, { $inc: { ratingCount: 1, ratingSum: stars } });
  res.json({ ok: true });
});

// ---------------------------------------------------------------- public: provider joins (KYC)
const MAX_IMG = 2.5e6;
const MAX_WORK_PHOTOS = 4;
function parseImage(dataUrl) {
  const m = /^data:((?:image\/(?:jpeg|png|webp|gif|heic|heif))|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(typeof dataUrl === 'string' ? dataUrl : '');
  if (!m) return null;
  const data = Buffer.from(m[2], 'base64');
  return data.length >= 50 && data.length <= MAX_IMG ? { contentType: m[1], data } : null;
}

async function checkProvider(b, { admin = false } = {}) {
  const errors = {};
  const [lines, towns] = await Promise.all([getLines(true), townNames()]);
  const line = lines.find((l) => l.key === b.category);
  if (!b.fullName?.trim()) errors.fullName = 'Enter the full name as it appears on the NRC';
  if (!line) errors.category = 'Choose a service category';
  const allowed = line ? line.subServices.map((s) => s.name) : [];
  if (!Array.isArray(b.services) || !b.services.length || !b.services.every((s) => allowed.includes(s))) errors.services = 'Choose at least one service';
  if (!phoneOk(b.phone)) errors.phone = 'Enter a valid WhatsApp number';
  if (b.altPhone && !phoneOk(b.altPhone)) errors.altPhone = 'Invalid phone number';
  if (!towns.includes(b.city)) errors.city = 'Choose the town you are based in';
  if (!b.area?.trim()) errors.area = 'Tell us your area or neighbourhood';
  if (!b.nrc?.trim()) errors.nrc = 'Enter your NRC number as written on your card';
  else if (await BannedNrc.exists({ nrc: normNrc(b.nrc) })) errors.nrc = 'This NRC number cannot be registered. Please contact QCZ.';
  if (!admin || b.momoNumber) {
    if (!phoneOk(b.momoNumber)) errors.momoNumber = 'Enter your registered Mobile Money number';
    if (!MOMO_NETWORKS.includes(b.momoNetwork)) errors.momoNetwork = 'Choose MTN, Airtel or Zamtel';
  }
  if (!admin) {
    if (!b.guarantorName?.trim()) errors.guarantorName = 'Enter a local guarantor name';
    if (!phoneOk(b.guarantorPhone)) errors.guarantorPhone = 'Enter a valid guarantor phone number';
    if (b.acceptedStrikePolicy !== true) errors.acceptedStrikePolicy = 'You must accept the 3-Strike Accountability Policy';
    if (b.agreedToTerms !== true) errors.agreedToTerms = 'You must accept the Terms & Conditions';
    const k = b.kyc || {};
    if (!parseImage(k.nrcFront)) errors.nrcFront = 'Upload a clear photo of the NRC front (JPG or PNG)';
    if (!parseImage(k.nrcBack)) errors.nrcBack = 'Upload a clear photo of the NRC back (JPG or PNG)';
    if (!parseImage(k.selfie)) errors.selfie = 'Upload a selfie holding your NRC next to your face';
    if (!Array.isArray(k.proof) || !k.proof.length || k.proof.length > 3 || !k.proof.every(parseImage)) errors.proof = 'Upload 1 to 3 photos of your trade certificate, licence or equipment/property proof';
  }
  if (b.workPhotos != null && (!Array.isArray(b.workPhotos) || b.workPhotos.length > MAX_WORK_PHOTOS || !b.workPhotos.every(parseImage))) errors.workPhotos = `Add up to ${MAX_WORK_PHOTOS} photos (JPG or PNG)`;
  return { errors, line };
}

const providerFields = (b) => ({
  fullName: b.fullName, businessName: str(b.businessName, 100), category: b.category, nrc: str(b.nrc, 20) || undefined, phone: clean(b.phone),
  altPhone: b.altPhone ? clean(b.altPhone) : undefined, city: b.city, area: b.area, services: b.services, details: str(b.details, 400),
  experienceYears: b.experienceYears ? Number(b.experienceYears) : undefined, momoNumber: b.momoNumber ? clean(b.momoNumber) : undefined, momoNetwork: b.momoNetwork || undefined,
  guarantorName: str(b.guarantorName, 100), guarantorPhone: b.guarantorPhone ? clean(b.guarantorPhone) : undefined,
});

async function saveKyc(providerId, kyc = {}) {
  const items = [['nrcFront', kyc.nrcFront], ['nrcBack', kyc.nrcBack], ['selfie', kyc.selfie], ...(Array.isArray(kyc.proof) ? kyc.proof.map((p) => ['proof', p]) : [])];
  for (const [slot, url] of items) {
    const img = parseImage(url);
    if (!img) continue;
    if (slot !== 'proof') await KycFile.deleteMany({ provider: providerId, slot });
    await KycFile.create({ provider: providerId, slot, ...img });
  }
}

async function saveWorkPhotos(providerId, photos, approved = false) {
  for (const url of Array.isArray(photos) ? photos.slice(0, MAX_WORK_PHOTOS) : []) {
    const img = parseImage(url);
    if (img) await WorkPhoto.create({ provider: providerId, approved, ...img });
  }
}

router.post('/providers', submitLimiter, async (req, res) => {
  const b = req.body || {};
  const { errors } = await checkProvider(b);
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const doc = await Provider.create({ ...providerFields(b), agreedToTerms: true, acceptedStrikePolicy: true });
  await saveKyc(doc._id, b.kyc);
  await saveWorkPhotos(doc._id, b.workPhotos);
  res.status(201).json({ id: doc._id, message: 'Thanks for joining. Our verification team will check your documents and call you.' });
});

// ---------------------------------------------------------------- provider wallet: top-up or buy a pack (identified by registered phone)
async function providerByPhone(phone) {
  if (!phoneOk(phone)) throw httpError(400, 'Enter the phone number you registered with');
  const re = new RegExp(`${last9(phone)}$`);
  const p = await Provider.findOne({ status: 'verified', $or: [{ phone: re }, { altPhone: re }] });
  if (!p) throw httpError(404, 'We could not find a verified provider with that number. Check the number, or call us if you have just joined.');
  return p;
}
const plansFor = (line, p) => (line.plans || []).filter((pl) => pl.online !== false && (!pl.scope?.length || pl.scope.some((s) => p.services.includes(s))));

router.post('/pay/wallet/lookup', payLimiter, async (req, res) => {
  const p = await providerByPhone(req.body?.phone);
  const line = (await getLines(true)).find((l) => l.key === p.category);
  res.json({ qczId: provCode(p), nrcRef: normNrc(p.nrc || ''), name: p.fullName.split(' ')[0], line: line.name, walletMin: walletMinFor(line, p.services), plans: plansFor(line, p), leadPrice: line.leadPrice, unit: line.unit });
});

router.post('/pay/wallet', payLimiter, async (req, res) => {
  const { phone, type, amount, planKey, email } = req.body || {};
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw httpError(400, 'Enter a valid email or leave it blank');
  const p = await providerByPhone(phone);
  const line = (await getLines(true)).find((l) => l.key === p.category);
  if (type === 'plan') {
    const plan = plansFor(line, p).find((x) => x.key === planKey);
    if (!plan) throw httpError(400, 'Choose a plan');
    return res.json(await startPlanPayment(p, plan, email));
  }
  const amt = Number(amount);
  const min = walletMinFor(line, p.services);
  if (!Number.isInteger(amt) || amt < min || amt > 5000) throw httpError(400, `Enter a whole amount from K${min} to K5,000`);
  res.json(await startTopupPayment(p, amt, email));
});

// Flutterwave sends the customer back to the web app, which calls this to verify with Flutterwave. We never trust the URL itself.
router.get('/pay/verify', verifyLimiter, async (req, res) => {
  const { tx_ref: txRef, transaction_id: flwId, status } = req.query;
  if (!txRef) return res.status(400).json({ error: 'Missing reference' });
  // Settle even if the redirect carried no transaction id (we then look the payment up by our own reference)
  const tx = status !== 'cancelled' ? await settle(String(txRef), flwId ? String(flwId) : '') : await Transaction.findOne({ txRef: String(txRef) });
  if (!tx) return res.status(404).json({ error: 'Unknown payment reference' });
  res.json({ status: status === 'cancelled' && tx.status === 'pending' ? 'cancelled' : tx.status, purpose: tx.purpose, amount: tx.amount, planName: tx.planName });
});

// Optional safety net: Flutterwave calls this when a payment completes even if the customer closed the page. Needs FLW_SECRET_HASH.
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

// ================================================================ ADMIN
router.post('/admin/login', loginLimiter, emailLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (email) {
    const s = await Staff.findOne({ email: String(email).toLowerCase().trim() }).select('+hash +salt');
    if (!s || !(await checkPassword(s, String(password || '')))) return res.status(401).json({ error: 'Wrong email or password' });
    // Said only after the password is right, so it cannot be used to find out who has a login
    if (!s.active) return res.status(403).json({ error: 'This login has been switched off. Ask a Super Admin to switch it back on.' });
    s.lastLoginAt = new Date(); await s.save();
    const shift = await Shift.create({ staff: s._id, name: s.name, role: s.role });
    return res.json({ token: jwt.sign({ id: s._id, sid: String(shift._id) }, process.env.JWT_SECRET, { expiresIn: '12h' }), staff: { name: s.name, email: s.email, role: s.role } });
  }
  // Old shared password: only works until the first staff login exists
  if (!(await Staff.estimatedDocumentCount()) && process.env.ADMIN_PASSWORD && password === process.env.ADMIN_PASSWORD) {
    const shift = await Shift.create({ name: 'Admin', role: 'admin' });
    return res.json({ token: jwt.sign({ legacy: true, sid: String(shift._id) }, process.env.JWT_SECRET, { expiresIn: '12h' }), staff: { name: 'Admin', role: 'admin' } });
  }
  res.status(401).json({ error: 'Wrong email or password' });
});
// Sign-out is recorded so the Activity log shows exact shift times
router.post('/admin/logout', auth, async (req, res) => {
  const filter = req.staff.sid && mongoose.isValidObjectId(req.staff.sid) ? { _id: req.staff.sid } : { staff: req.staff.id, logoutAt: { $exists: false } };
  await Shift.findOneAndUpdate({ ...filter, logoutAt: { $exists: false } }, { logoutAt: new Date(), endedBy: 'logout' }, { sort: { loginAt: -1 } });
  res.json({ ok: true });
});
router.get('/admin/me', auth, (req, res) => res.json({ name: req.staff.name, role: req.staff.role }));

router.get('/admin/requests', auth, async (_req, res) => {
  const list = await populateRequest(Request.find({ status: { $ne: 'awaiting_payment' } }).sort('-createdAt').limit(1000)).lean();
  res.json(list.map((r) => ({ ...r, code: reqCode(r), overdue: isOverdue(r, SLA_MINUTES) })));
});
router.get('/admin/providers', auth, async (req, res) => res.json((await Provider.find().select(req.staff.role === 'dispatcher' ? '' : '+nrc').sort('-createdAt').limit(1000)).map((p) => ({ ...p.toJSON(), code: provCode(p) }))));

// Link the client opens to rate the job (staff send it by WhatsApp once the job is done)
router.post('/admin/requests/:id/rating-link', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findOne({ _id: req.params.id, status: { $in: ['matched', 'closed'] }, matchedProvider: { $exists: true, $ne: null } }).select('+rateToken'));
  if (!r) return res.status(404).json({ error: 'Only matched jobs can be rated.' });
  if (r.rating?.stars) return res.status(409).json({ error: 'This job has already been rated.' });
  if (!r.rateToken) { r.rateToken = crypto.randomBytes(18).toString('hex'); await r.save(); }
  res.json({ token: r.rateToken });
});

router.get('/admin/summary', auth, only(...SENIOR), async (_req, res) => {
  // Every figure comes from the money ledger (Payment). Wallet movement is shown so the cards can be checked against each other.
  const rows = await Payment.aggregate([{ $group: { _id: '$kind', amount: { $sum: '$amount' }, wallet: { $sum: '$walletDelta' }, leads: { $sum: '$leadsDelta' } } }]);
  const k = Object.fromEntries(rows.map((r) => [r._id, r]));
  const [held, heldLeads, credits] = await Promise.all([
    Provider.aggregate([{ $group: { _id: null, t: { $sum: '$walletBalance' }, l: { $sum: '$bundleLeads' } } }]).then((r) => r[0] || { t: 0, l: 0 }),
    null,
    ClientCredit.aggregate([{ $group: { _id: null, t: { $sum: '$balance' } } }]).then((r) => r[0]?.t || 0),
  ]);
  const walletTopups = k.topup?.amount || 0; const bundlesSold = k.plan?.amount || 0;
  const ledgerWallet = rows.reduce((s, r) => s + r.wallet, 0);
  res.json({
    bookingFees: k.booking?.amount || 0,
    providerTopups: walletTopups + bundlesSold,
    walletBalances: held.t,
    creditsOutstanding: credits,
    breakdown: {
      walletTopups, bundlesSold,
      leadFeesUsed: -((k.lead?.wallet || 0) + (k.refund?.wallet || 0)), // wallet money spent on leads, after refunds
      adjustments: k.adjustment?.wallet || 0,
      forfeited: -(k.forfeit?.wallet || 0),
      bundleLeadsLeft: held.l,
      notInLedger: held.t - ledgerWallet, // wallet money that has no ledger entry (for example test data created directly)
    },
  });
});

// ---- requests
router.patch('/admin/requests/:id', auth, async (req, res) => {
  const upd = {};
  if (['new', 'contacted', 'closed'].includes(req.body.status)) upd.status = req.body.status;
  else if (req.body.status) return res.status(400).json({ error: 'Use the Match action to connect a provider' });
  if (typeof req.body.notes === 'string') upd.notes = req.body.notes.slice(0, 1000);
  if (typeof req.body.city === 'string' && (await townNames()).includes(req.body.city)) upd.city = req.body.city;
  const doc = validId(req.params.id) && (await populateRequest(Request.findOneAndUpdate({ _id: req.params.id, status: { $nin: ['matched', 'awaiting_payment'] } }, upd, { new: true })));
  if (doc && upd.status) await audit(req, 'Request status', doc.fullName, `${doc.service}: ${upd.status}`);
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found, or already matched. Unmatch it first to change the status.' });
});

// Connect a client to a provider. The provider is charged one lead (bundle leads first, then wallet).
router.post('/admin/requests/:id/match', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findOne({ _id: req.params.id, status: { $in: ['new', 'contacted'] } }));
  const p = validId(req.body?.providerId) && (await Provider.findById(req.body.providerId));
  if (!r || !p) return res.status(404).json({ error: 'Request or provider not found, or the request is already matched' });
  const line = (await getLines(true)).find((l) => l.key === r.category);
  if (!isAvailable(p)) return res.status(409).json({ code: 'UNAVAILABLE', error: 'That provider is not verified and active right now (or is suspended).' });
  if (p.category !== r.category || !p.services.includes(r.service)) return res.status(409).json({ code: 'SERVICE_MISMATCH', error: 'That provider does not offer this service.' });
  if (r.category !== 'transport' && r.city && p.city && r.city !== p.city && !req.body?.override)
    return res.status(409).json({ code: 'CITY_MISMATCH', error: `${p.businessName || p.fullName} is in ${p.city} but the client is in ${r.city}.` });
  const cost = leadCost(line, r.service, r.quantity);
  if (!canAfford(p, cost)) return res.status(409).json({ code: 'WALLET_EMPTY', error: `${p.businessName || p.fullName}'s wallet is too low for this lead (K${cost.total}). Dispatch to them is paused until they top up.` });
  const claimed = await Request.findOneAndUpdate({ _id: r._id, status: { $in: ['new', 'contacted'] } }, { status: 'matched', matchedProvider: p._id, matchedAt: new Date() }, { new: true });
  if (!claimed) return res.status(409).json({ error: 'Someone else just matched this request.' });
  try {
    claimed.leadCharge = await chargeLead(p, claimed, cost);
    await claimed.save();
  } catch (e) {
    await Request.updateOne({ _id: r._id }, { status: r.status, $unset: { matchedProvider: 1, matchedAt: 1 } });
    throw e;
  }
  await audit(req, 'Matched job', r.fullName, `${r.service} to ${p.businessName || p.fullName}`);
  res.json(await populateRequest(Request.findById(r._id)));
});

// Undo a match: the provider's lead is refunded
router.post('/admin/requests/:id/unmatch', auth, async (req, res) => {
  const r = validId(req.params.id) && (await Request.findOne({ _id: req.params.id, status: 'matched' }).select('+rateToken'));
  if (!r) return res.status(404).json({ error: 'Not found' });
  await refundLead(r);
  if (r.rating?.stars) await Provider.updateOne({ _id: r.matchedProvider }, { $inc: { ratingCount: -1, ratingSum: -r.rating.stars } }); // the rating belonged to that match
  r.rating = undefined; r.rateToken = undefined;
  await audit(req, 'Unmatched job', r.fullName, r.service);
  r.status = 'contacted'; r.matchedProvider = undefined; r.matchedAt = undefined; r.leadCharge = undefined;
  await r.save();
  res.json(await populateRequest(Request.findById(r._id)));
});

// QCZ could not match the client: close the request and keep their K5 as credit for their next request
router.post('/admin/requests/:id/unmatched', auth, only(...SENIOR), async (req, res) => {
  const r = validId(req.params.id) && (await Request.findOne({ _id: req.params.id, status: { $in: ['new', 'contacted'] } }));
  if (!r) return res.status(404).json({ error: 'Not found' });
  const paid = ['paid', 'credit'].includes(r.bookingStatus) && !r.creditIssued;
  r.status = 'closed'; r.unmatchedReason = str(req.body?.reason, 200) || 'No provider available'; r.creditIssued = paid || r.creditIssued;
  await r.save();
  if (paid) {
    const fee = r.bookingFee || BILLING.bookingFee;
    await ClientCredit.updateOne({ phone: last9(r.phone) }, { $inc: { balance: fee } }, { upsert: true });
    await Payment.create({ kind: 'credit_issued', amount: fee, request: r._id, note: 'No match: booking fee kept as credit' });
  }
  await audit(req, paid ? 'Issued K5 credit' : 'Closed unmatched', r.fullName, r.service);
  res.json(await populateRequest(Request.findById(r._id)));
});

// ---- providers
const noNrc = (id) => Provider.findById(id).select('+nrc');

router.post('/admin/providers', auth, only(...SENIOR), async (req, res) => {
  const { errors } = await checkProvider(req.body || {}, { admin: true });
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const b = req.body;
  const doc = await Provider.create({ ...providerFields(b), agreedToTerms: true, acceptedStrikePolicy: !!b.acceptedStrikePolicy, status: PROVIDER_STATUSES.includes(b.status) ? b.status : 'pending', notes: str(b.notes, 1000) });
  await saveKyc(doc._id, b.kyc);
  await audit(req, 'Added provider', doc.fullName);
  res.status(201).json(await noNrc(doc._id));
});

router.put('/admin/providers/:id', auth, only(...SENIOR), async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const { errors } = await checkProvider(req.body || {}, { admin: true });
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const b = req.body;
  const set = { ...providerFields(b), acceptedStrikePolicy: !!b.acceptedStrikePolicy };
  const unset = {};
  for (const k of Object.keys(set)) if (set[k] === undefined) { unset[k] = 1; delete set[k]; }
  const doc = await Provider.findByIdAndUpdate(req.params.id, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) }, { new: true }).select('+nrc');
  if (!doc) return res.status(404).json({ error: 'Not found' });
  await saveKyc(doc._id, b.kyc);
  await audit(req, 'Edited provider', doc.fullName);
  res.json(doc);
});

router.patch('/admin/providers/:id', auth, only(...SENIOR), async (req, res) => {
  const upd = {};
  if (PROVIDER_STATUSES.includes(req.body.status)) upd.status = req.body.status;
  if (typeof req.body.active === 'boolean') upd.active = req.body.active;
  if (typeof req.body.notes === 'string') upd.notes = req.body.notes.slice(0, 1000);
  if (typeof req.body.city === 'string' && (await townNames()).includes(req.body.city)) upd.city = req.body.city;
  const doc = validId(req.params.id) && (await Provider.findByIdAndUpdate(req.params.id, upd, { new: true }).select('+nrc'));
  if (doc) await audit(req, 'Provider update', doc.fullName, Object.entries(upd).filter(([k]) => k !== 'notes').map(([k, v]) => `${k}: ${v}`).join(', '));
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
});

// Staff view of the uploaded ID documents (never public)
router.get('/admin/providers/:id/kyc', auth, only(...SENIOR), async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const files = await KycFile.find({ provider: req.params.id }).sort('createdAt').lean();
  res.json(files.map((f) => ({ id: f._id, slot: f.slot, dataUrl: `data:${f.contentType};base64,${f.data.toString('base64')}` })));
});
router.post('/admin/providers/:id/kyc', auth, only(...SENIOR), async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  await saveKyc(req.params.id, req.body?.kyc);
  res.json({ ok: true });
});
// Work photos: staff approve before they appear in the public directory
router.get('/admin/providers/:id/photos', auth, only(...SENIOR), async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const list = await WorkPhoto.find({ provider: req.params.id }).sort('createdAt').lean();
  res.json(list.map((f) => ({ id: f._id, approved: f.approved, dataUrl: `data:${f.contentType};base64,${f.data.toString('base64')}` })));
});
router.post('/admin/providers/:id/photos', auth, only(...SENIOR), async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  if ((await WorkPhoto.countDocuments({ provider: req.params.id })) + (req.body?.photos?.length || 0) > MAX_WORK_PHOTOS) return res.status(400).json({ error: `A provider can have up to ${MAX_WORK_PHOTOS} work photos.` });
  await saveWorkPhotos(req.params.id, req.body?.photos, true);
  res.json({ ok: true });
});
router.patch('/admin/photos/:id', auth, only(...SENIOR), async (req, res) => {
  const ph = validId(req.params.id) && (await WorkPhoto.findByIdAndUpdate(req.params.id, { approved: req.body?.approved === true }, { new: true }).select('provider approved'));
  if (!ph) return res.status(404).json({ error: 'Not found' });
  await audit(req, ph.approved ? 'Approved work photo' : 'Hid work photo', String(ph.provider));
  res.json({ ok: true });
});
router.delete('/admin/photos/:id', auth, only(...SENIOR), async (req, res) => {
  validId(req.params.id) && (await WorkPhoto.deleteOne({ _id: req.params.id }));
  res.json({ ok: true });
});
router.delete('/admin/kyc/:fileId', auth, only(...SENIOR), async (req, res) => {
  validId(req.params.fileId) && (await KycFile.deleteOne({ _id: req.params.fileId }));
  res.json({ ok: true });
});

// Wallet: staff can add or remove money and leads (for example after a cash or mobile money payment)
router.post('/admin/providers/:id/wallet', auth, only(...SENIOR), async (req, res) => {
  const money = Number(req.body?.money || 0); const leads = Number(req.body?.leads || 0);
  if (!validId(req.params.id) || !Number.isFinite(money) || !Number.isInteger(leads) || (!money && !leads)) return res.status(400).json({ error: 'Enter an amount in kwacha and/or a number of leads' });
  const cash = req.body?.receivedCash === true && money > 0;
  const note = str(req.body?.note, 300);
  const how = req.body?.method === 'ussd' ? 'ussd' : 'manual';
  if (!cash) {
    // Free credit or a deduction is not money received, so a second senior person must approve it (two-person rule)
    if (note.length < 5) return res.status(400).json({ error: 'Write a short reason for this wallet change (for the audit log).' });
    const prov = await Provider.findById(req.params.id).select('fullName businessName');
    if (!prov) return res.status(404).json({ error: 'Not found' });
    const name = prov.businessName || prov.fullName;
    const a = await Approval.create({ type: 'wallet_adjust', summary: `Wallet change for ${name}: ${money ? `K${money}` : ''}${money && leads ? ' and ' : ''}${leads ? `${leads} leads` : ''}`, reason: note, payload: { providerId: String(prov._id), money, leads }, requestedBy: { id: req.staff.id, name: req.staff.name } });
    await audit(req, 'Requested wallet change', name, `${money ? `K${money}` : ''} ${leads ? `${leads} leads` : ''}: ${note}`);
    return res.status(202).json({ pending: true, approval: a._id, message: 'Wallet change requested. A different Admin or the Operations Manager must approve it before it applies.' });
  }
  const p = await adjustWallet(req.params.id, { money, leads, kind: 'topup', amount: money, method: how, note: note || (how === 'ussd' ? 'Top-up by USSD confirmed by QCZ staff' : 'Payment received by QCZ staff') });
  await audit(req, 'Wallet top-up', p.businessName || p.fullName, `K${money}${leads ? ` and ${leads} leads` : ''} (${how === 'ussd' ? 'USSD' : 'cash'} received)${note ? ': ' + note.slice(0, 100) : ''}`);
  res.json(p);
});
router.get('/admin/providers/:id/payments', auth, only(...SENIOR), async (req, res) => res.json(validId(req.params.id) ? await Payment.find({ provider: req.params.id }).sort('-createdAt').limit(100) : []));

// 3-Strike Accountability Policy: 1 warning, 2 = 7-day suspension, 3 = permanent delisting and forfeiture of wallet credit
router.post('/admin/providers/:id/strike', auth, only(...SENIOR), async (req, res) => {
  const p = validId(req.params.id) && (await Provider.findById(req.params.id).select('+nrc'));
  if (!p) return res.status(404).json({ error: 'Not found' });
  const note = str(req.body?.note, 300);
  if (req.body?.action === 'remove') {
    if (!p.strikes) return res.status(400).json({ error: 'No strikes to remove' });
    p.strikes -= 1; p.strikeLog.push({ at: new Date(), action: 'removed', note });
    if (p.strikes < 2) p.suspendedUntil = undefined;
  } else {
    if (p.strikes >= 3) return res.status(400).json({ error: 'Already delisted' });
    p.strikes += 1; p.strikeLog.push({ at: new Date(), action: `strike ${p.strikes}`, note });
    if (p.strikes === 2) p.suspendedUntil = new Date(Date.now() + 7 * 864e5);
    if (p.strikes === 3) {
      p.status = 'delisted'; p.active = false;
      if (p.walletBalance || p.bundleLeads) await Payment.create({ kind: 'forfeit', walletDelta: -p.walletBalance, leadsDelta: -p.bundleLeads, provider: p._id, note: 'Third strike: credit forfeited' });
      p.walletBalance = 0; p.bundleLeads = 0;
      if (p.nrc) await BannedNrc.updateOne({ nrc: normNrc(p.nrc) }, { nrc: normNrc(p.nrc), name: p.fullName, reason: 'Third strike' }, { upsert: true });
    }
  }
  await p.save();
  await audit(req, req.body?.action === 'remove' ? 'Removed strike' : `Added strike ${p.strikes}`, p.businessName || p.fullName, note);
  res.json(p);
});


// ---- remove a provider (also deletes their ID documents)
router.delete('/admin/providers/:id', auth, only(...SENIOR), async (req, res) => {
  const p = validId(req.params.id) && (await Provider.findById(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  await KycFile.deleteMany({ provider: p._id });
  await Provider.deleteOne({ _id: p._id });
  await audit(req, 'Removed provider', p.businessName || p.fullName);
  res.json({ ok: true });
});

// ---- team logins. Super Admin manages every login; an Admin manages Operations Managers and Staff only.
const superExists = async () => !!(await Staff.exists({ role: 'superadmin', active: true }));
const liveTopCount = (except) => Staff.countDocuments({ role: { $in: ['superadmin', 'admin'] }, active: true, ...(except ? { _id: { $ne: except } } : {}) });
const liveSuperCount = (except) => Staff.countDocuments({ role: 'superadmin', active: true, ...(except ? { _id: { $ne: except } } : {}) });
// Would removing, demoting or switching off this login leave the business without a top login?
async function lastTopGuard(s) {
  if (s.role === 'superadmin' && s.active && !(await liveSuperCount(s._id)) ) return 'There must always be at least one active Super Admin.';
  if (['superadmin', 'admin'].includes(s.role) && s.active && !(await liveTopCount(s._id))) return 'There must always be at least one active Super Admin or Admin.';
  return '';
}
// Forgot password: emails a one-time link when email is set up. Always answers the same, so it cannot be used to find out who has a login.
const forgotLimiter = limiter(60 * 60 * 1000, 6, 'Too many reset requests. Please wait an hour or ask a Super Admin for a link.');
router.post('/admin/forgot', forgotLimiter, async (req, res) => {
  const email = str(req.body?.email, 120).toLowerCase();
  const s = email && (await Staff.findOne({ email, active: true }));
  if (s) { const url = await createResetLink(s, 'self-service'); await sendMailTo(s.email, 'Reset your Quick Connect Zambia password', `Hello ${s.name},\n\nUse this link to choose a new password. It works once and expires in ${RESET_MINUTES} minutes:\n${url}\n\nIf you did not ask for this, ignore this email.`); }
  res.json({ ok: true, message: 'If that email has a login and email sending is set up, a reset link is on its way. If nothing arrives in a few minutes, ask a Super Admin for a link.', emailEnabled: !!process.env.SMTP_HOST });
});
router.get('/admin/reset-password/check', async (req, res) => res.json({ valid: !!(await findReset(req.query.t)) }));
router.post('/admin/reset-password', limiter(15 * 60 * 1000, 20, WAIT), async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'Use at least 8 characters' });
  const s = await useReset(token, password);
  if (!s) return res.status(400).json({ error: 'This link has expired or was already used. Ask a Super Admin for a new one.' });
  await AuditLog.create({ staff: s._id, staffName: s.name, role: s.role, action: 'Password reset by link', target: s.name });
  res.json({ ok: true });
});
router.post('/admin/staff/:id/reset-link', auth, only('admin'), async (req, res) => {
  const s = validId(req.params.id) && (await Staff.findById(req.params.id));
  if (!s) return res.status(404).json({ error: 'Not found' });
  const self = String(s._id) === String(req.staff.id);
  if (!self && !canManage(req.staff.role, s.role, await superExists())) return res.status(403).json({ error: 'Only a Super Admin can reset that login.' });
  const url = await createResetLink(s, req.staff.name);
  await audit(req, 'Created password reset link', s.name, s.role);
  res.json({ url, minutes: RESET_MINUTES });
});
router.get('/admin/staff', auth, only('admin'), async (_req, res) => res.json(await Staff.find().sort('createdAt')));
router.post('/admin/staff', auth, only('admin'), async (req, res) => {
  const { name, email, password, role } = req.body || {};
  const errors = {};
  if (!str(name, 80)) errors.name = 'Enter a name';
  if (!/^\S+@\S+\.\S+$/.test(str(email, 120))) errors.email = 'Enter a valid email';
  if (!STAFF_ROLES.includes(role)) errors.role = 'Choose an access level';
  else if (!canManage(req.staff.role, role, await superExists())) errors.role = 'Only a Super Admin can add that access level.';
  if (typeof password !== 'string' || password.length < 8) errors.password = 'Use at least 8 characters';
  if (!errors.email && (await Staff.exists({ email: email.toLowerCase().trim() }))) errors.email = 'That email already has a login';
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const s = await Staff.create({ name: str(name, 80), email: email.toLowerCase().trim(), role, ...(await hashPassword(password)) });
  await audit(req, 'Created staff login', s.name, role);
  res.status(201).json(await Staff.findById(s._id));
});
router.patch('/admin/staff/:id', auth, only('admin'), async (req, res) => {
  const s = validId(req.params.id) && (await Staff.findById(req.params.id));
  if (!s) return res.status(404).json({ error: 'Not found' });
  const { name, role, active, password } = req.body || {};
  const self = String(s._id) === String(req.staff.id);
  const sup = await superExists();
  // Everyone may change their own name and password; nobody may change their own level or switch themselves off
  if (self && ((role && role !== s.role) || typeof active === 'boolean')) return res.status(400).json({ error: self && active === false ? 'You cannot switch off your own login.' : 'You cannot change your own access level. Ask a Super Admin.' });
  if (!self && !canManage(req.staff.role, s.role, sup)) return res.status(403).json({ error: 'Only a Super Admin can change that login.' });
  if (role && role !== s.role) {
    if (!STAFF_ROLES.includes(role)) return res.status(400).json({ error: 'Choose an access level' });
    if (!canManage(req.staff.role, role, sup)) return res.status(403).json({ error: 'Only a Super Admin can give that access level.' });
  }
  const demote = role && role !== s.role && !['superadmin'].includes(role) && s.role === 'superadmin';
  const demoteTop = role && role !== s.role && !['superadmin', 'admin'].includes(role) && ['superadmin', 'admin'].includes(s.role);
  if (demote || demoteTop || active === false) { const g = await lastTopGuard(s); if (g && (active === false || demote || demoteTop)) return res.status(400).json({ error: g }); }
  if (name) s.name = str(name, 80);
  if (STAFF_ROLES.includes(role)) s.role = role;
  if (typeof active === 'boolean') s.active = active;
  if (password) { if (String(password).length < 8) return res.status(400).json({ error: 'Use at least 8 characters' }); Object.assign(s, await hashPassword(String(password))); }
  await s.save();
  await audit(req, password ? 'Reset staff password' : 'Changed staff login', s.name, `${s.role}${s.active ? '' : ', switched off'}`);
  res.json(await Staff.findById(s._id));
});
router.delete('/admin/staff/:id', auth, only('admin'), async (req, res) => {
  const s = validId(req.params.id) && (await Staff.findById(req.params.id));
  if (!s) return res.status(404).json({ error: 'Not found' });
  if (String(s._id) === String(req.staff.id)) return res.status(400).json({ error: 'You cannot delete your own login.' });
  if (!canManage(req.staff.role, s.role, await superExists())) return res.status(403).json({ error: 'Only a Super Admin can delete that login.' });
  const g = await lastTopGuard(s); if (g) return res.status(400).json({ error: g });
  await Staff.deleteOne({ _id: s._id });
  await audit(req, 'Deleted staff login', s.name, s.role);
  res.json({ ok: true });
});

// ---- activity history
router.get('/admin/activity', auth, only(...SENIOR), async (req, res) => {
  const f = {};
  if (req.query.staff && validId(req.query.staff)) f.staff = req.query.staff;
  res.json(await AuditLog.find(f).sort('-at').limit(300));
});

// ---- homepage banner (senior staff)
router.get('/admin/banner', auth, only(...SENIOR), async (_req, res) => res.json((await Setting.findOne({ key: 'banner' }).lean())?.value || { on: false, text: '' }));
router.put('/admin/banner', auth, only(...SENIOR), async (req, res) => {
  const value = { on: req.body?.on === true, text: str(req.body?.text, 300) };
  await Setting.updateOne({ key: 'banner' }, { key: 'banner', value }, { upsert: true });
  await audit(req, 'Homepage banner', value.on ? 'on' : 'off', value.text);
  res.json(value);
});

// ---- spreadsheet downloads (CSV opens in Excel)
const csvCell = (v) => { const s = v == null ? '' : v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"` : s; };
const sendCsv = (res, name, rows) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n'));
};
router.get('/admin/export/:what', auth, async (req, res) => {
  const { what } = req.params;
  if (what === 'payments' ? !isTop(req.staff.role) : !SENIOR.includes(req.staff.role)) return res.status(403).json({ error: 'Your access level cannot download this.' });
  if (what === 'requests') {
    const list = await Request.find({ status: { $ne: 'awaiting_payment' } }).populate('matchedProvider', 'fullName businessName').sort('-createdAt').lean();
    return sendCsv(res, 'qcz-requests', [['Date', 'Client', 'Phone', 'Town', 'Area', 'Line', 'Service', 'Qty', 'Details', 'Status', 'Booking', 'Provider', 'Credit issued'],
      ...list.map((r) => [r.createdAt, r.fullName, r.phone, r.city, r.area, r.category, r.service, r.quantity, r.details, r.status, r.bookingStatus, r.matchedProvider?.businessName || r.matchedProvider?.fullName, r.creditIssued ? 'yes' : ''])]);
  }
  if (what === 'providers') {
    const list = await Provider.find().select('+nrc').sort('-createdAt').lean();
    return sendCsv(res, 'qcz-providers', [['Joined', 'Name', 'Business', 'Phone', 'Town', 'Area', 'Line', 'Services', 'Status', 'Active', 'Strikes', 'Wallet K', 'Bundle leads', 'MoMo network', 'MoMo number', 'NRC', 'Guarantor', 'Guarantor phone'],
      ...list.map((p) => [p.createdAt, p.fullName, p.businessName, p.phone, p.city, p.area, p.category, (p.services || []).join('; '), p.status, p.active !== false ? 'yes' : 'no', p.strikes, p.walletBalance, p.bundleLeads, p.momoNetwork, p.momoNumber, p.nrc, p.guarantorName, p.guarantorPhone])]);
  }
  if (what === 'payments') {
    const list = await Payment.find().populate('provider', 'fullName businessName').populate('request', 'fullName service').sort('-createdAt').limit(20000).lean();
    return sendCsv(res, 'qcz-money', [['Date', 'Type', 'Amount K', 'Wallet change K', 'Leads change', 'Provider', 'Client', 'Service', 'Note', 'Method'],
      ...list.map((x) => [x.createdAt, x.kind, x.amount, x.walletDelta, x.leadsDelta, x.provider?.businessName || x.provider?.fullName, x.request?.fullName, x.request?.service, x.note, x.method])]);
  }
  res.status(404).json({ error: 'Unknown export' });
});

// ---- service lines, sub-services, rates
router.use('/admin/lines', auth, (req, res, next) => {
  if (req.method !== 'GET') res.on('finish', async () => {
    if (res.statusCode >= 400) return;
    try {
      const id = req.path.split('/')[1]; const b = req.body || {};
      const line = validId(id) ? await ServiceLine.findById(id).select('name') : null;
      const bits = [];
      if (b.leadPrice !== undefined) bits.push(`lead price K${b.leadPrice}`);
      if (b.walletMin !== undefined) bits.push(`minimum top-up K${b.walletMin}`);
      if (b.unit) bits.push(`charged per ${b.unit}`);
      if (Array.isArray(b.plans)) bits.push(`rollover plans (${b.plans.map((x) => `${x.name} K${x.price}`).join(', ')})`);
      if (Array.isArray(b.quickTasks)) bits.push('quick-select tasks');
      if (b.active !== undefined) bits.push(b.active ? 'shown to the public' : 'hidden from the public');
      if (b.guide !== undefined) bits.push('price guide');
      if (b.name && !req.path.includes('subservices')) bits.push(`name "${b.name}"`);
      const sub = req.path.includes('subservices');
      const action = req.method === 'DELETE' ? 'Deleted a service' : sub ? (req.method === 'POST' ? 'Added a sub-service' : 'Edited a sub-service') : req.method === 'POST' ? 'Added a service line' : 'Edited a service line';
      await audit(req, action, line?.name || b.name || '', bits.length ? 'Changed: ' + bits.join('; ') : (sub && b.name ? b.name : ''));
    } catch { /* logging must never break the request */ }
  });
  next();
});
router.get('/admin/lines', auth, only(...SENIOR), async (_req, res) => res.json(await getLines(true)));

router.post('/admin/lines', auth, only('admin'), async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 80);
  if (!name) return res.status(400).json({ error: 'Enter a name for the service line' });
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `line-${Date.now()}`;
  if (await ServiceLine.exists({ key })) return res.status(400).json({ error: 'A service line with that name already exists' });
  const order = ((await ServiceLine.findOne().sort('-order').select('order').lean())?.order || 0) + 1;
  const doc = await ServiceLine.create({
    key, name, icon: str(b.icon, 8) || '🛠️', blurb: str(b.blurb, 300), placeholder: str(b.placeholder, 300) || `e.g. Describe what you need...`, order,
    leadPrice: Number(b.leadPrice) || 0, walletMin: Number(b.walletMin) || 0,
    fields: [{ key: 'when', label: 'When do you need it?', type: 'text', required: true }], subServices: [],
  });
  res.status(201).json(doc);
});

router.patch('/admin/lines/:id', auth, only('admin'), async (req, res) => {
  const b = req.body || {}; const upd = {};
  for (const k of ['name', 'blurb', 'placeholder', 'icon']) if (typeof b[k] === 'string') upd[k] = b[k].trim().slice(0, 300);
  for (const k of ['leadPrice', 'walletMin', 'order']) if (b[k] !== undefined && Number.isFinite(Number(b[k])) && Number(b[k]) >= 0) upd[k] = Number(b[k]);
  if (typeof b.active === 'boolean') upd.active = b.active;
  if (['lead', 'seat', 'worker'].includes(b.unit)) upd.unit = b.unit;
  if (Array.isArray(b.quickTasks)) upd.quickTasks = b.quickTasks.map((t) => str(t, 90)).filter(Boolean).slice(0, 3);
  if (Array.isArray(b.plans)) {
    const plans = b.plans.map((p) => ({ key: str(p.key, 40) || `plan-${crypto.randomBytes(3).toString('hex')}`, name: str(p.name, 80), price: Number(p.price), leads: Number(p.leads) || 0, scope: Array.isArray(p.scope) ? p.scope.map((s) => str(s, 120)).filter(Boolean) : [], online: p.online !== false }));
    if (plans.some((p) => !p.name || !(p.price >= 0))) return res.status(400).json({ error: 'Every plan needs a name and a price' });
    upd.plans = plans;
  }
  const doc = validId(req.params.id) && (await ServiceLine.findByIdAndUpdate(req.params.id, upd, { new: true }));
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
});

router.post('/admin/lines/:id/subservices', auth, only('admin'), async (req, res) => {
  const line = validId(req.params.id) && (await ServiceLine.findById(req.params.id));
  const name = str(req.body?.name, 120);
  if (!line || !name) return res.status(400).json({ error: 'Enter a name for the sub-service' });
  if (line.subServices.some((s) => s.name.toLowerCase() === name.toLowerCase())) return res.status(400).json({ error: 'That sub-service already exists in this line' });
  line.subServices.push({ name, hint: str(req.body?.hint, 200), guide: str(req.body?.guide, 160) });
  await line.save();
  res.status(201).json(line);
});

router.patch('/admin/lines/:id/subservices/:sid', auth, only('admin'), async (req, res) => {
  const line = validId(req.params.id) && (await ServiceLine.findById(req.params.id));
  const sub = line?.subServices.id(req.params.sid);
  if (!sub) return res.status(404).json({ error: 'Not found' });
  const b = req.body || {};
  if (typeof b.hint === 'string') sub.hint = b.hint.trim().slice(0, 200);
  if (typeof b.guide === 'string') sub.guide = b.guide.trim().slice(0, 160);
  if (typeof b.active === 'boolean') sub.active = b.active;
  if (b.leadPrice === null || b.leadPrice === '') sub.leadPrice = undefined; else if (b.leadPrice !== undefined && Number(b.leadPrice) >= 0) sub.leadPrice = Number(b.leadPrice);
  if (b.walletMin === null || b.walletMin === '') sub.walletMin = undefined; else if (b.walletMin !== undefined && Number(b.walletMin) >= 0) sub.walletMin = Number(b.walletMin);
  if (typeof b.name === 'string' && b.name.trim() && b.name.trim() !== sub.name) {
    const old = sub.name; const nn = b.name.trim().slice(0, 120);
    if (line.subServices.some((s) => s.name.toLowerCase() === nn.toLowerCase())) return res.status(400).json({ error: 'That name is already used in this line' });
    sub.name = nn;
    // keep existing providers and requests pointing at the renamed service
    await Provider.updateMany({ category: line.key, services: old }, { $set: { 'services.$': nn } });
    await Request.updateMany({ category: line.key, service: old }, { $set: { service: nn } });
  }
  await line.save();
  res.json(line);
});

// ---- towns: Active vs Coming Soon, boarding house Min-Max rates
router.get('/admin/towns', auth, only(...SENIOR), async (_req, res) => res.json(await Town.find().sort('name')));
router.post('/admin/towns', auth, only('admin'), async (req, res) => {
  const name = str(req.body?.name, 60);
  if (!name) return res.status(400).json({ error: 'Enter the town name' });
  if (await Town.exists({ name: new RegExp(`^${esc(name)}$`, 'i') })) return res.status(400).json({ error: 'That town already exists' });
  res.status(201).json(await Town.create({ name, status: TOWN_STATUSES.includes(req.body?.status) ? req.body.status : 'coming_soon' }));
});
router.patch('/admin/towns/:id', auth, only('admin'), async (req, res) => {
  const b = req.body || {}; const upd = {}; const unset = {};
  if (TOWN_STATUSES.includes(b.status)) upd.status = b.status;
  if (typeof b.hidden === 'boolean') upd.hidden = b.hidden;
  if (Array.isArray(b.areas)) upd.areas = [...new Set(b.areas.map((x) => str(x, 60)).filter(Boolean))].slice(0, 200);
  for (const k of ['boardingMin', 'boardingMax']) {
    if (b[k] === '' || b[k] === null) unset[k] = 1; else if (b[k] !== undefined && Number(b[k]) >= 0) upd[k] = Number(b[k]);
  }
  const doc = validId(req.params.id) && (await Town.findByIdAndUpdate(req.params.id, { $set: upd, ...(Object.keys(unset).length ? { $unset: unset } : {}) }, { new: true }));
  if (doc) await audit(req, 'Town update', doc.name, Object.keys(upd).join(', '));
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
});
// Delete a town that was never used (for example a test town). Used towns can be hidden instead.
router.delete('/admin/towns/:id', auth, only('admin'), async (req, res) => {
  const t = validId(req.params.id) && (await Town.findById(req.params.id));
  if (!t) return res.status(404).json({ error: 'Not found' });
  if ((await Provider.exists({ city: t.name })) || (await Request.exists({ city: t.name }))) return res.status(400).json({ error: `${t.name} already has providers or requests. Hide it instead so it disappears from the public site.` });
  await Town.deleteOne({ _id: t._id });
  await audit(req, 'Deleted town', t.name);
  res.json({ ok: true });
});

router.use(opsRouter);

export default router;
