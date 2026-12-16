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
  return v !== null && v !== '' && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : BILLING.bookingFee;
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
// What staff typed per network (blank number = use the dedicated QCZ MoMo number below)
export async function getUssdRaw() {
  const v = await read('ussd', null);
  const d = DEFAULT_USSD;
  return {
    note: v?.note ?? d.note,
    networks: Object.fromEntries(NETWORKS.map((n) => [n.key, { ...d.networks[n.key], ...(v?.networks?.[n.key] || {}) }])),
  };
}
// What clients and providers see: every network falls back to the one dedicated QCZ MoMo number
export async function getUssd() {
  const [raw, c] = await Promise.all([getUssdRaw(), getContact()]);
  return {
    note: raw.note,
    networks: Object.fromEntries(NETWORKS.map((n) => [n.key, { ...raw.networks[n.key], number: raw.networks[n.key].number || c.momo.number, name: raw.networks[n.key].name || c.momo.name }])),
  };
}
export const ussdEnabled = (u) => NETWORKS.some((n) => u.networks[n.key].number);

// Contact numbers (calls / WhatsApp), official email and the dedicated MoMo number. All editable in Admin Settings.
export const DEFAULT_CONTACT = {
  phones: [{ id: 'dispatch', label: 'Dispatch desk', number: '0976 392 848', call: true, whatsapp: true }],
  email: '',
  momo: { number: '+260575570770', name: '' },
};
export async function getContact() {
  const v = await read('contact', null);
  return {
    phones: Array.isArray(v?.phones) ? v.phones : DEFAULT_CONTACT.phones,
    email: v?.email ?? DEFAULT_CONTACT.email,
    momo: { ...DEFAULT_CONTACT.momo, ...(v?.momo || {}) },
  };
}

// Who pays Flutterwave's fee: 'client' (added on top at checkout, set in the Flutterwave dashboard) or 'qcz'
export async function getGatewayPayer() { return (await read('gatewayPayer', 'client')) === 'qcz' ? 'qcz' : 'client'; }

// "Reset Money to zero": the ledger and treasury only count records from this moment on (nothing is deleted)
export async function getMoneyBaseline() { const v = await read('moneyBaseline', null); const d = v ? new Date(v) : null; return d && !isNaN(d) ? d : null; }

// Estimated Flutterwave charge, percent of each online payment (used only for the Treasury estimate)
export async function getGatewayPct() {
  const v = Number(await read('gatewayFeePct', 3));
  return Number.isFinite(v) && v >= 0 && v <= 20 ? v : 3;
}
