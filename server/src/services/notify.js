import nodemailer from 'nodemailer';
import { ALERT_PHONE } from '../meta.js';

// Alerts to QCZ staff. Each channel switches on only when its settings exist, so nothing breaks if one is missing.
//   Email:    SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, ALERT_EMAIL (and optional MAIL_FROM)
//   WhatsApp: WHATSAPP_TOKEN, WHATSAPP_PHONE_ID (Meta WhatsApp Cloud API). Optional WHATSAPP_TEMPLATE (an approved template with one {{1}} text variable)
let transport;
const mailer = () => (transport ||= nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_PORT === '465', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }));

async function sendEmail(subject, text) {
  if (!process.env.SMTP_HOST || !process.env.ALERT_EMAIL) return;
  await mailer().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: process.env.ALERT_EMAIL, subject, text });
}

async function sendWhatsApp(text) {
  if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_ID) return;
  const body = process.env.WHATSAPP_TEMPLATE
    ? { messaging_product: 'whatsapp', to: ALERT_PHONE, type: 'template', template: { name: process.env.WHATSAPP_TEMPLATE, language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' }, components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\s*\n\s*/g, ' | ').slice(0, 900) }] }] } }
    : { messaging_product: 'whatsapp', to: ALERT_PHONE, type: 'text', text: { body: text } };
  const res = await fetch(`https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}`);
}

// Mail to one person (password reset links). Returns false when email is not set up, so the caller can fall back to a copyable link.
export async function sendMailTo(to, subject, text) {
  if (!process.env.SMTP_HOST || !to) return false;
  try { await mailer().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text }); return true; } catch (e) { console.error('Mail failed:', e.message); return false; }
}

// Never throws: an alert failing must not break a client's request.
export async function alertStaff(subject, text) {
  const results = await Promise.allSettled([sendEmail(subject, text), sendWhatsApp(`${subject}\n${text}`)]);
  results.forEach((r) => r.status === 'rejected' && console.error('Alert failed:', r.reason?.message));
}

export const alertsConfigured = () => !!((process.env.SMTP_HOST && process.env.ALERT_EMAIL) || (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID));

export const announceRequest = (r) =>
  alertStaff('New QCZ request', `${r.service} in ${r.area}, ${r.city || ''}\n${r.fullName} · ${r.phone}\n${String(r.description).slice(0, 160)}\nOpen the dashboard to match a provider.`);
