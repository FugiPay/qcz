import crypto from 'crypto';
import PasswordReset from '../models/PasswordReset.js';
import Staff from '../models/Staff.js';
import { hashPassword } from './staff.js';

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
export const RESET_MINUTES = 60;
const webBase = () => (process.env.WEB_URL || (process.env.CLIENT_ORIGIN || '').split(',')[0] || 'https://qczambia.web.app').trim().replace(/\/$/, '');

// Makes a fresh link (older unused links for the same login stop working)
export async function createResetLink(staff, createdBy = '') {
  await PasswordReset.deleteMany({ staff: staff._id, usedAt: { $exists: false } });
  const token = crypto.randomBytes(32).toString('hex');
  await PasswordReset.create({ staff: staff._id, tokenHash: sha(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60000), createdBy });
  return `${webBase()}/#reset?t=${token}`;
}

export async function findReset(token) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ''))) return null;
  const r = await PasswordReset.findOne({ tokenHash: sha(token), usedAt: { $exists: false }, expiresAt: { $gt: new Date() } });
  return r;
}

export async function useReset(token, password) {
  const r = await findReset(token);
  if (!r) return null;
  const s = await Staff.findById(r.staff);
  if (!s) return null;
  Object.assign(s, await hashPassword(password));
  await s.save();
  r.usedAt = new Date(); await r.save();
  return s;
}
