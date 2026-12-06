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

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');

const app = express();
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || '*').split(',') }));
// Provider sign-up and admin provider forms carry ID photos, so they accept bigger bodies (rate limited first)
app.post('/api/providers', rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 }), express.json({ limit: '12mb' }));
app.use('/api/admin/providers', express.json({ limit: '12mb' }));
app.use(express.json({ limit: '50kb' }));
app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api', api);
app.use((err, _req, res, _next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

const port = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz')
  .then(ensureDefaults)
  .then(ensureFirstAdmin)
  .then(() => { startJobs(); app.listen(port, () => console.log(`QCZ API on :${port}`)); })
  .catch((e) => { console.error('Mongo connection failed', e.message); process.exit(1); });
