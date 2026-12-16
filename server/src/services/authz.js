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
export const only = (...roles) => (req, res, next) => (roles.includes(req.staff?.role) ? next() : res.status(403).json({ error: 'Your access level cannot do this. Ask a Top-Level Admin or the Operations Manager.' }));
export const SENIOR = ['admin', 'manager'];
