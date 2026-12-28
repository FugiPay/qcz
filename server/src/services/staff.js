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

// Who may manage whom. Super Admin: every login. Admin: Operations Managers and Staff only.
// Until a Super Admin exists, Admins keep full control of logins (so nobody is locked out after an upgrade).
export const canManage = (actorRole, targetRole, superExists = true) => {
  if (actorRole === 'superadmin') return true;
  if (actorRole === 'admin') return ['manager', 'dispatcher'].includes(targetRole) || !superExists;
  return false;
};

// First start: create the first login from ADMIN_EMAIL + ADMIN_PASSWORD (the owner, so a Super Admin) when nobody exists yet
export async function ensureFirstAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, RESET_ADMIN, SUPER_ADMIN_EMAIL } = process.env;
  // Recovery: set RESET_ADMIN=true (with ADMIN_EMAIL and ADMIN_PASSWORD) and restart to create or repair that login:
  // it is switched on, made a Super Admin and given that password. Remove RESET_ADMIN afterwards.
  if (RESET_ADMIN === 'true' && ADMIN_EMAIL && ADMIN_PASSWORD) {
    const email = ADMIN_EMAIL.toLowerCase().trim();
    const h = await hashPassword(ADMIN_PASSWORD);
    const s = await Staff.findOne({ email });
    if (s) { Object.assign(s, { role: 'superadmin', active: true, ...h }); await s.save(); } else await Staff.create({ name: 'Admin', email, role: 'superadmin', ...h });
    console.log(`RESET_ADMIN: Super Admin login ready for ${email}. Remove RESET_ADMIN from the environment now.`);
  } else if (!(await Staff.estimatedDocumentCount()) && ADMIN_EMAIL && ADMIN_PASSWORD) {
    await Staff.create({ name: 'Admin', email: ADMIN_EMAIL.toLowerCase().trim(), role: 'superadmin', ...(await hashPassword(ADMIN_PASSWORD)) });
    console.log(`Created first Super Admin login: ${ADMIN_EMAIL}`);
  }
  // Print a one-time password reset link in the logs for this login (Render > Logs). Remove RESET_LINK_EMAIL afterwards.
  if (process.env.RESET_LINK_EMAIL) {
    const s = await Staff.findOne({ email: process.env.RESET_LINK_EMAIL.toLowerCase().trim() });
    if (s) { const { createResetLink } = await import('./reset.js'); console.log(`PASSWORD RESET LINK for ${s.email} (valid 60 minutes, works once): ${await createResetLink(s, 'server start')}`); } else console.log(`RESET_LINK_EMAIL: no login found for ${process.env.RESET_LINK_EMAIL}`);
  }
  // Promote one existing login to Super Admin (switch it on too). Safe to leave set; remove it once the right people are Super Admins.
  if (SUPER_ADMIN_EMAIL) {
    const r = await Staff.updateOne({ email: SUPER_ADMIN_EMAIL.toLowerCase().trim() }, { $set: { role: 'superadmin', active: true } });
    console.log(r.matchedCount ? `SUPER_ADMIN_EMAIL: ${SUPER_ADMIN_EMAIL} is a Super Admin.` : `SUPER_ADMIN_EMAIL: no login found for ${SUPER_ADMIN_EMAIL}. Create it first or use RESET_ADMIN.`);
  }
}

export async function audit(req, action, target = '', detail = '') {
  try {
    await AuditLog.create({ staff: req.staff?.id, staffName: req.staff?.name || 'Admin', role: req.staff?.role, action, target: String(target).slice(0, 150), detail: String(detail).slice(0, 500) });
  } catch (e) { console.error('Audit failed', e.message); }
}
