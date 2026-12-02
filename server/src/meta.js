// Fixed settings. Service lines, sub-services, towns and prices live in the database (see data/serviceLines.js for the defaults).
export const BILLING = { currency: 'K', currencyCode: 'ZMW', bookingFee: 5 };

// 'awaiting_payment' = client has filled the form but not yet paid the K5 booking fee (hidden from staff until paid)
export const STATUSES = ['awaiting_payment', 'new', 'contacted', 'matched', 'closed'];
export const PROVIDER_STATUSES = ['pending', 'verified', 'rejected', 'delisted'];
export const MOMO_NETWORKS = ['MTN', 'Airtel', 'Zamtel'];
export const KYC_SLOTS = ['nrcFront', 'nrcBack', 'selfie', 'proof'];

export const SLA_MINUTES = 20; // unmatched-request alert
export const ALERT_PHONE = process.env.ALERT_PHONE || '260976392848';
export const TOWN_STATUSES = ['active', 'coming_soon'];

// Best-effort guess of a town from free text such as "Kaonga, Mazabuka" (used by seed and the migration script)
export const townOfText = (t = '', towns = []) => towns.find((c) => c !== 'Other' && new RegExp(`\\b${c}\\b`, 'i').test(t));
