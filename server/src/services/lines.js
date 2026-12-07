import ServiceLine from '../models/ServiceLine.js';
import Town from '../models/Town.js';
import { DEFAULT_LINES, DEFAULT_TOWNS } from '../data/serviceLines.js';

// First start: copy the default service lines and towns into the database. After that, staff manage them in the dashboard.
export async function ensureDefaults() {
  if ((await ServiceLine.countDocuments()) === 0) {
    await ServiceLine.insertMany(DEFAULT_LINES.map((l, i) => ({ ...l, order: i + 1 })));
    console.log('Loaded default service lines');
  }
  if ((await Town.countDocuments()) === 0) {
    await Town.insertMany(DEFAULT_TOWNS);
    console.log('Loaded default towns');
  }
}

export const getLines = (all = false) => ServiceLine.find(all ? {} : { active: true }).sort('order').lean();
export const getTowns = () => Town.find({ hidden: { $ne: true } }).sort({ status: 1, name: 1 }).lean();
export const townNames = async () => (await getTowns()).map((t) => t.name);

export const findSub = (line, name) => line?.subServices?.find((s) => s.name === name && s.active !== false);
export const unitOf = (line, sub) => sub?.unit || line.unit || 'lead';
export const priceOf = (line, sub) => (sub?.leadPrice ?? line.leadPrice ?? 0);

// What a provider pays for one confirmed request: price x number of seats/workers (or x1 for per-lead services)
export function leadCost(line, subName, quantity = 1) {
  const sub = findSub(line, subName);
  const unit = unitOf(line, sub);
  const n = unit === 'lead' ? 1 : Math.max(1, Number(quantity) || 1);
  const unitPrice = priceOf(line, sub);
  return { leads: n, unitPrice, total: n * unitPrice, unit };
}

// Smallest top-up for a provider: the highest minimum across the services they offer
export function walletMinFor(line, serviceNames = []) {
  if (!serviceNames.length) return line.walletMin || 0;
  return Math.max(...serviceNames.map((n) => findSub(line, n)?.walletMin ?? line.walletMin ?? 0));
}

// Public view of a line (no inactive sub-services)
export const publicLine = (l) => ({
  id: l.key, name: l.name, icon: l.icon, blurb: l.blurb, placeholder: l.placeholder, fields: l.fields,
  services: l.subServices.filter((s) => s.active !== false).map((s) => s.name),
  subServices: l.subServices.filter((s) => s.active !== false).map((s) => ({ name: s.name, hint: s.hint, guide: s.guide || '', highlight: !!s.highlight, boarding: !!s.boarding, unit: unitOf(l, s), leadPrice: priceOf(l, s), walletMin: s.walletMin ?? l.walletMin })),
  leadPrice: l.leadPrice, walletMin: l.walletMin, unit: l.unit || 'lead', plans: l.plans,
});
