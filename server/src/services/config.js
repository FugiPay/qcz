import Setting from '../models/Setting.js';
import { BILLING } from '../meta.js';

// Settings edited in the dashboard (no code change needed). Read through a short cache so busy pages stay fast.
const cache = new Map();
async function read(key, fallback) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 15000) return hit.v;
  const d = await Setting.findOne({ key }).lean();
  const v = d?.value ?? fallback;
  cache.set(key, { v, at: Date.now() });
  return v;
}
export async function writeSetting(key, value) {
  await Setting.findOneAndUpdate({ key }, { value }, { upsert: true });
  cache.delete(key);
}

export async function getBookingFee() {
  const v = await read('bookingFee', null);
  return Number.isFinite(Number(v)) && v !== null ? Number(v) : BILLING.bookingFee;
}

// Manual mobile-money (USSD) payment details. QCZ fills in its collection numbers and the exact dial steps in the dashboard.
export const NETWORKS = [
  { key: 'mtn', name: 'MTN' },
  { key: 'airtel', name: 'Airtel' },
  { key: 'zamtel', name: 'Zamtel' },
];
export const DEFAULT_USSD = {
  note: 'Mobile money transfers can carry a network fee. Please add it so the full amount reaches us.',
  networks: Object.fromEntries(NETWORKS.map((n) => [n.key, {
    number: '', name: '',
    steps: `1. Open your ${n.name} Mobile Money menu on your phone (dial the ${n.name} Money USSD code).\n2. Choose Send Money (or Pay).\n3. Enter the QCZ ${n.name} number shown above.\n4. Enter the amount, then the reference shown on this page.\n5. Confirm with your PIN. Keep the SMS confirmation.`,
  }])),
};
export async function getUssd() {
  const v = await read('ussd', null);
  const d = DEFAULT_USSD;
  return {
    note: v?.note ?? d.note,
    networks: Object.fromEntries(NETWORKS.map((n) => [n.key, { ...d.networks[n.key], ...(v?.networks?.[n.key] || {}) }])),
  };
}
export const ussdEnabled = (u) => NETWORKS.some((n) => u.networks[n.key].number);

// Estimated Flutterwave charge, percent of each online payment (used only for the Treasury estimate)
export async function getGatewayPct() {
  const v = Number(await read('gatewayFeePct', 3));
  return Number.isFinite(v) && v >= 0 && v <= 20 ? v : 3;
}
