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
  const { ADMIN_EMAIL, ADMIN_PASSWORD, RESET_ADMIN } = process.env;
  // Recovery: set RESET_ADMIN=true (with ADMIN_EMAIL and ADMIN_PASSWORD) and restart to create or repair that admin login. Remove RESET_ADMIN afterwards.
  if (RESET_ADMIN === 'true' && ADMIN_EMAIL && ADMIN_PASSWORD) {
    const email = ADMIN_EMAIL.toLowerCase().trim();
    const h = await hashPassword(ADMIN_PASSWORD);
    const s = await Staff.findOne({ email });
    if (s) { Object.assign(s, { role: 'admin', active: true, ...h }); await s.save(); } else await Staff.create({ name: 'Admin', email, role: 'admin', ...h });
    console.log(`RESET_ADMIN: admin login ready for ${email}. Remove RESET_ADMIN from the environment now.`);
    return;
  }
  if (await Staff.estimatedDocumentCount()) return;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return;
  await Staff.create({ name: 'Admin', email: ADMIN_EMAIL.toLowerCase().trim(), role: 'admin', ...(await hashPassword(ADMIN_PASSWORD)) });
  console.log(`Created first admin login: ${ADMIN_EMAIL}`);
}

export async function audit(req, action, target = '', detail = '') {
  try {
    await AuditLog.create({ staff: req.staff?.id, staffName: req.staff?.name || 'Admin', role: req.staff?.role, action, target: String(target).slice(0, 150), detail: String(detail).slice(0, 500) });
  } catch (e) { console.error('Audit failed', e.message); }
}
