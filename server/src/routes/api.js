import { Router } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import Listing from '../models/Listing.js';
import { CATEGORIES, CATEGORY_IDS, SERVICES_BY_CATEGORY, ALL_SERVICES, LISTING_STATUSES } from '../meta.js';

const router = Router();
const submitLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

const clean = (p) => String(p || '').replace(/\s|-/g, '');
const phoneOk = (p) => /^(\+?260|0)\d{9}$/.test(clean(p));
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function auth(req, res, next) {
  try {
    jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

router.get('/meta', (_req, res) => res.json({ categories: CATEGORIES, statuses: LISTING_STATUSES }));

// ---- Public directory: approved listings only. Phone numbers are public by design (the listing owner consents). ----
router.get('/listings', async (req, res) => {
  const filter = { status: 'verified' };
  if (CATEGORY_IDS.includes(req.query.category)) filter.category = req.query.category;
  if (ALL_SERVICES.includes(req.query.service)) filter.services = req.query.service;
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) {
    const re = new RegExp(esc(q), 'i');
    filter.$or = [{ fullName: re }, { businessName: re }, { area: re }, { details: re }];
  }
  const list = await Listing.find(filter)
    .select('fullName businessName category services area phone whatsapp details experienceYears')
    .sort('-createdAt')
    .limit(300)
    .lean();
  res.json(list.map(({ _id, ...l }) => ({ id: _id, ...l })));
});

// ---- Anyone can ask to be listed; it appears after admin approval ----
router.post('/listings', submitLimiter, async (req, res) => {
  const b = req.body || {};
  const errors = {};
  if (!b.fullName?.trim()) errors.fullName = 'Enter your full name';
  if (!CATEGORY_IDS.includes(b.category)) errors.category = 'Choose a category';
  const allowed = SERVICES_BY_CATEGORY[b.category] || [];
  if (!Array.isArray(b.services) || !b.services.length || !b.services.every((s) => allowed.includes(s)))
    errors.services = 'Choose at least one service';
  if (!b.area?.trim()) errors.area = 'Tell us where you are based';
  if (!phoneOk(b.phone)) errors.phone = 'Enter a valid Zambian phone number, e.g. 0976392848';
  if (b.whatsapp && !phoneOk(b.whatsapp)) errors.whatsapp = 'Invalid WhatsApp number';
  if (b.consentPublic !== true) errors.consentPublic = 'You must agree to have your details shown in the directory';
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const doc = await Listing.create({
    fullName: b.fullName, businessName: b.businessName, category: b.category, services: b.services,
    area: b.area, phone: clean(b.phone), whatsapp: b.whatsapp ? clean(b.whatsapp) : undefined,
    details: b.details, experienceYears: b.experienceYears ? Number(b.experienceYears) : undefined,
    nrc: b.nrc, consentPublic: true,
  });
  res.status(201).json({ id: doc._id, message: 'Thanks! Your listing will appear in the directory once we have reviewed it.' });
});

// ---- Admin ----
router.post('/admin/login', loginLimiter, (req, res) => {
  if (!process.env.ADMIN_PASSWORD || req.body?.password !== process.env.ADMIN_PASSWORD)
    return res.status(401).json({ error: 'Wrong password' });
  res.json({ token: jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '12h' }) });
});

router.get('/admin/listings', auth, async (_req, res) => res.json(await Listing.find().select('+nrc').sort('-createdAt').limit(1000)));

router.patch('/admin/listings/:id', auth, async (req, res) => {
  const upd = {};
  if (LISTING_STATUSES.includes(req.body.status)) upd.status = req.body.status;
  if (typeof req.body.notes === 'string') upd.notes = req.body.notes.slice(0, 1000);
  const doc = mongoose.isValidObjectId(req.params.id) && (await Listing.findByIdAndUpdate(req.params.id, upd, { new: true }).select('+nrc'));
  doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
});

router.delete('/admin/listings/:id', auth, async (req, res) => {
  const doc = mongoose.isValidObjectId(req.params.id) && (await Listing.findByIdAndDelete(req.params.id));
  doc ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' });
});

export default router;
