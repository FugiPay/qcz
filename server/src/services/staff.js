import crypto from 'crypto';
import { promisify } from 'util';
import Staff from '../models/Staff.js';
import AuditLog from '../models/AuditLog.js';

const scrypt = promisify(crypto.scrypt);

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64)).toString('hex');
  return { salt, hash };
}
export async function checkPassword(staff, password) {
  if (!staff?.hash || !staff?.salt) return false;
  const h = Buffer.from((await scrypt(password, staff.salt, 64)).toString('hex'));
  const s = Buffer.from(staff.hash);
  return h.length === s.length && crypto.timingSafeEqual(h, s);
}
export const normNrc = (v) => String(v || '').replace(/[^0-9a-z]/gi, '').toLowerCase();

// First start: create the first Top-Level Admin from ADMIN_EMAIL + ADMIN_PASSWORD (only when nobody exists yet)
export async function ensureFirstAdmin() {
  if (await Staff.estimatedDocumentCount()) return;
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return;
  await Staff.create({ name: 'Admin', email: ADMIN_EMAIL, role: 'admin', ...(await hashPassword(ADMIN_PASSWORD)) });
  console.log(`Created first admin login: ${ADMIN_EMAIL}`);
}

export async function audit(req, action, target = '', detail = '') {
  try {
    await AuditLog.create({ staff: req.staff?.id, staffName: req.staff?.name || 'Admin', role: req.staff?.role, action, target: String(target).slice(0, 150), detail: String(detail).slice(0, 500) });
  } catch (e) { console.error('Audit failed', e.message); }
}
