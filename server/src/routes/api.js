import { Router } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import Request from '../models/Request.js';
import Provider from '../models/Provider.js';
import mongoose from 'mongoose';
import { SERVICES, WHEN, BUDGETS, STATUSES, PROVIDER_STATUSES } from '../meta.js';

const router = Router();
const submitLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

const phoneOk = (p) => /^(\+?260|0)\d{9}$/.test(String(p || '').replace(/\s|-/g, ''));
const clean = (p) => String(p || '').replace(/\s|-/g, '');

function auth(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

router.get('/meta', (_req, res) =>
  res.json({ services: SERVICES, when: WHEN, budgets: BUDGETS, statuses: STATUSES, providerStatuses: PROVIDER_STATUSES })
);

// Public directory: verified providers only, no contact details or NRC
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
router.get('/providers', async (req, res) => {
  const filter = { status: 'verified' };
  if (SERVICES.includes(req.query.service)) filter.services = req.query.service;
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) {
    const re = new RegExp(esc(q), 'i');
    filter.$or = [{ fullName: re }, { businessName: re }, { area: re }];
  }
  const list = await Provider.find(filter)
    .select('fullName businessName services area experienceYears')
    .sort('-experienceYears')
    .limit(200)
    .lean();
  res.json(list.map(({ _id, ...p }) => ({ id: _id, ...p })));
});

// Client asks for an artisan
router.post('/requests', submitLimiter, async (req, res) => {
  const b = req.body || {};
  const errors = {};
  if (!b.fullName?.trim()) errors.fullName = 'Enter your full name';
  if (!phoneOk(b.phone)) errors.phone = 'Enter a valid Zambian phone number, e.g. 0976392848';
  if (!b.area?.trim()) errors.area = 'Choose or enter your area';
  if (!SERVICES.includes(b.service)) errors.service = 'Choose a service';
  if (!b.description?.trim()) errors.description = 'Describe the job in a few words';
  if (!WHEN.includes(b.when)) errors.when = 'Tell us when you need it';
  if (b.budget && !BUDGETS.includes(b.budget)) errors.budget = 'Invalid budget';
  let requestedProvider;
  if (b.providerId) {
    const prov = mongoose.isValidObjectId(b.providerId) && (await Provider.findOne({ _id: b.providerId, status: 'verified' }).select('services'));
    if (!prov) errors.providerId = 'That artisan is no longer available. Please choose another or continue without one.';
    else if (!prov.services.includes(b.service)) errors.service = 'This artisan does not offer that service';
    else requestedProvider = prov._id;
  }
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const doc = await Request.create({
    requestedProvider,
    fullName: b.fullName, phone: clean(b.phone), area: b.area, landmark: b.landmark,
    service: b.service, description: b.description, when: b.when, budget: b.budget || undefined,
  });
  res.status(201).json({ id: doc._id, message: 'Request received. We will call you to confirm within 30 minutes during working hours.' });
});

// Artisan joins
router.post('/providers', submitLimiter, async (req, res) => {
  const b = req.body || {};
  const errors = {};
  if (!b.fullName?.trim()) errors.fullName = 'Enter your full name';
  if (!b.nrc?.trim()) errors.nrc = 'NRC number is required for verification';
  if (!phoneOk(b.phone)) errors.phone = 'Enter a valid WhatsApp number';
  if (b.altPhone && !phoneOk(b.altPhone)) errors.altPhone = 'Invalid phone number';
  if (!b.area?.trim()) errors.area = 'Tell us where you are based';
  if (!Array.isArray(b.services) || !b.services.length || !b.services.every((s) => SERVICES.includes(s)))
    errors.services = 'Choose at least one service';
  if (b.agreedToTerms !== true) errors.agreedToTerms = 'You must accept that QCZ is a connector, not an employer';
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const doc = await Provider.create({
    fullName: b.fullName, businessName: b.businessName, nrc: b.nrc, phone: clean(b.phone),
    altPhone: b.altPhone ? clean(b.altPhone) : undefined, area: b.area, services: b.services,
    experienceYears: b.experienceYears ? Number(b.experienceYears) : undefined,
    momoNumber: b.momoNumber, agreedToTerms: true,
  });
  res.status(201).json({ id: doc._id, message: 'Thanks for joining. We will contact you to verify your details.' });
});

// Admin
router.post('/admin/login', loginLimiter, (req, res) => {
  if (!process.env.ADMIN_PASSWORD || req.body?.password !== process.env.ADMIN_PASSWORD)
    return res.status(401).json({ error: 'Wrong password' });
  res.json({ token: jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '12h' }) });
});

router.get('/admin/requests', auth, async (_req, res) =>
  res.json(await Request.find().populate('requestedProvider', 'fullName businessName phone').sort('-createdAt').limit(500))
);
router.get('/admin/providers', auth, async (_req, res) => res.json(await Provider.find().select('+nrc').sort('-createdAt').limit(500)));

router.patch('/admin/requests/:id', auth, async (req, res) => {
  const upd = {};
  if (STATUSES.includes(req.body.status)) upd.status = req.body.status;
  if (typeof req.body.notes === 'string') upd.notes = req.body.notes.slice(0, 1000);
  const doc = await Request.findByIdAndUpdate(req.params.id, upd, { new: true });
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
});

router.patch('/admin/providers/:id', auth, async (req, res) => {
  const upd = {};
  if (PROVIDER_STATUSES.includes(req.body.status)) upd.status = req.body.status;
  if (typeof req.body.notes === 'string') upd.notes = req.body.notes.slice(0, 1000);
  const doc = await Provider.findByIdAndUpdate(req.params.id, upd, { new: true });
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
});

export default router;
