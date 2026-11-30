import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import api from './routes/api.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');

const app = express();
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || '*').split(',') }));
app.use(express.json({ limit: '50kb' }));
app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api', api);
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const port = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz')
  .then(() => app.listen(port, () => console.log(`QCZ API on :${port} db succesfully connected`)))
  .catch((e) => { console.error('Mongo connection failed', e.message); process.exit(1); });
