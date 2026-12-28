import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import api from './routes/api.js';
import { ensureDefaults } from './services/lines.js';
import { startJobs } from './jobs.js';
import { ensureFirstAdmin } from './services/staff.js';
import { clientIp } from './services/ip.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');

const app = express();
// Render sits in front of the app: without this every visitor looked like one address, so the sign-in and sign-up limits were shared by everybody
app.set('trust proxy', true);
let ready = false;
const ORIGINS = (process.env.CLIENT_ORIGIN || '*').split(',').map((x) => x.trim().replace(/\/$/, '')).filter(Boolean);
// Firebase preview channels (qczambia--something.web.app) are the same app, so they may call the API too
const previewOk = (o) => /^https:\/\/qczambia(--[a-z0-9-]+)?\.(web\.app|firebaseapp\.com)$/.test(o || '');
app.use(cors({ origin: (origin, cb) => cb(null, !origin || ORIGINS.includes('*') || ORIGINS.includes(origin) || previewOk(origin)) }));
// Provider sign-up and admin provider forms carry ID photos, so they accept bigger bodies (rate limited first)
app.post('/api/providers', rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, keyGenerator: clientIp, validate: { trustProxy: false, xForwardedForHeader: false }, handler: (_q, r) => r.status(429).json({ error: 'Too many applications from this connection. Please wait a little and try again.' }) }), express.json({ limit: '28mb' }));
app.use('/api/admin/providers', express.json({ limit: '28mb' }));
app.use(express.json({ limit: '50kb' }));
app.get('/health', (_req, res) => res.json({ ok: true, database: ready }));
// While the database is unreachable, answer with a clear 503 instead of hanging; the website then offers the WhatsApp booking option
app.use('/api', (_req, res, next) => (mongoose.connection.readyState === 1 && ready ? next() : res.status(503).json({ error: 'Service temporarily unavailable', down: true })));
app.use('/api', api);
app.use((err, _req, res, _next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

const port = process.env.PORT || 5000;
// Start listening straight away (so the host sees the service as up) and keep retrying the database instead of exiting
app.listen(port, () => console.log(`QCZ API on :${port}`));
async function boot() {
  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz', { serverSelectionTimeoutMS: 8000 });
      await ensureDefaults();
      await ensureFirstAdmin();
      ready = true; startJobs(); console.log('QCZ database ready');
      return;
    } catch (e) {
      console.error(`Startup attempt ${attempt} failed: ${e.message}`);
      await mongoose.disconnect().catch(() => {});
      await new Promise((r) => setTimeout(r, Math.min(30000, attempt * 5000)));
    }
  }
}
boot();
