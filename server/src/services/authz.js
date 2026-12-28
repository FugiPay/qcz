import jwt from 'jsonwebtoken';
import Staff from '../models/Staff.js';

// Staff sign-in. Roles: admin (full access), manager (Operations Manager), dispatcher (Staff / Dispatcher)
export async function auth(req, res, next) {
  try {
    const t = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
    if (t.legacy) { req.staff = { id: undefined, name: 'Admin', role: 'admin', sid: t.sid }; return next(); }
    const s = await Staff.findById(t.id);
    if (!s || !s.active) return res.status(401).json({ error: 'Unauthorized' });
    req.staff = { id: s._id, name: s.name, role: s.role, sid: t.sid };
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}
// Use after auth: only these roles may continue
// A Super Admin can do everything an Admin can, so every 'admin' gate also lets 'superadmin' through
export const only = (...roles) => (req, res, next) => (roles.includes(req.staff?.role) || req.staff?.role === 'superadmin' ? next() : res.status(403).json({ error: 'Your access level cannot do this. Ask an Admin or the Operations Manager.' }));
export const SENIOR = ['superadmin', 'admin', 'manager'];
export const isTop = (role) => role === 'admin' || role === 'superadmin';
