import React, { useEffect, useState } from 'react';
import { api, compressImage as compress } from './api.js';
import { inRestWindow, QUEUE_NOTICE } from './hours.js';

export const Field = ({ label, hint, error, children }) => (
  <label className="field">
    <span className="label">{label}</span>
    {hint && <span className="hint">{hint}</span>}
    {children}
    {error && <span className="error">{error}</span>}
  </label>
);

export const Section = ({ title, children }) => (
  <fieldset className="section-box">
    <legend>{title}</legend>
    {children}
  </fieldset>
);

export const Success = ({ message, onAgain, again = 'Submit another' }) => (
  <div className="card success">
    <div className="tick">✓</div>
    <h2>Thank you!</h2>
    <p>{message}</p>
    <button className="btn" onClick={onAgain}>{again}</button>
  </div>
);

// Official logo badge at web/public/logo.png (taken from the client's document header). Falls back to a "Q" badge.
export function Logo() {
  const [ok, setOk] = useState(true);
  return ok
    ? <><img src="/logo.png" alt="" className="logo-img" onError={() => setOk(false)} /><span className="brand-text">Quick Connect <b>Zambia</b><small className="tagline">Your link to verified service providers</small></span></>
    : <><span className="logo">Q</span><span className="brand-text">Quick Connect <b>Zambia</b><small className="tagline">Your link to verified service providers</small></span></>;
}

// Shown Friday 14:00 to Saturday 18:00 (Zambia time)
export function QueueBanner() {
  const [rest, setRest] = useState(inRestWindow());
  useEffect(() => { const t = setInterval(() => setRest(inRestWindow()), 60000); return () => clearInterval(t); }, []);
  return rest ? <div className="queue-banner" role="status">🌙 {QUEUE_NOTICE}</div> : null;
}

// The full Terms & Conditions, loaded from the server so the text lives in one place
export function TermsModal({ onClose }) {
  const [terms, setTerms] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.terms().then(setTerms).catch(() => setErr('Could not load the Terms & Conditions. Please try again.'));
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal terms-modal" role="dialog" aria-modal="true" aria-label="Terms and Conditions" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{terms?.title || 'Terms & Conditions'}</h3><button className="x" onClick={onClose} aria-label="Close">×</button></div>
        <div className="terms-body">
          {err && <p className="error">{err}</p>}
          {!terms && !err && <p className="muted">Loading…</p>}
          {terms && <p className="muted">{terms.subtitle}</p>}
          {terms?.sections.map((s) => (<section key={s.h}><h4>{s.h}</h4><p>{s.p}</p></section>))}
        </div>
        <div className="modal-foot"><button className="btn" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}

// "Terms & Conditions" link that opens the pop-up
export function TermsLink({ children = 'Terms & Conditions' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}>{children}</button>
      {open && <TermsModal onClose={() => setOpen(false)} />}
    </>
  );
}

// A form input generated from a service line's field definition
export function DynamicField({ def, value, onChange, error }) {
  const common = { value: value ?? '', onChange: (e) => onChange(e.target.value) };
  let input;
  if (def.type === 'select') input = <select {...common}><option value="">Choose…</option>{def.options.map((o) => <option key={o}>{o}</option>)}</select>;
  else if (def.type === 'number') input = <input type="number" inputMode="numeric" min={def.min ?? 0} max={def.max} {...common} />;
  else if (def.type === 'date') input = <input type="date" {...common} />;
  else if (def.type === 'datetime') input = <input type="datetime-local" {...common} />;
  else input = <input {...common} placeholder={def.placeholder} />;
  return <Field label={`${def.label}${def.required ? ' *' : ''}`} error={error}>{input}</Field>;
}

// Photo picker for KYC uploads. Shrinks the photo in the browser first. `value` is a data URL (or an array when `multiple`).
export function PhotoInput({ label, hint, error, value, onChange, multiple = false, capture, max = 3 }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const list = multiple ? value || [] : value ? [value] : [];
  async function pick(e) {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    setBusy(true); setMsg('');
    try {
      const urls = await Promise.all(files.slice(0, multiple ? max - list.length : 1).map((f) => compress(f)));
      onChange(multiple ? [...list, ...urls].slice(0, max) : urls[0]);
    } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  }
  const remove = (i) => onChange(multiple ? list.filter((_, k) => k !== i) : '');
  return (
    <div className="field">
      <span className="label">{label}</span>
      {hint && <span className="hint">{hint}</span>}
      <div className="photos">
        {list.map((u, i) => (
          <div key={i} className="photo">{String(u).startsWith('data:application/pdf') ? <span className="pdf-tile">PDF</span> : <img src={u} alt="" />}<button type="button" onClick={() => remove(i)} aria-label="Remove photo">×</button></div>
        ))}
        {(multiple ? list.length < max : !list.length) && (
          <label className="photo add">
            <input type="file" accept="image/*,application/pdf" multiple={multiple} onChange={pick} hidden />
            <span>{busy ? '…' : '＋'}</span><small>{list.length ? 'Add another' : 'Add photo'}</small>
          </label>
        )}
      </div>
      {msg && <span className="error">{msg}</span>}
      {error && <span className="error">{error}</span>}
    </div>
  );
}

// Read-only star display, e.g. 4.5 (12)
export function Stars({ avg, count }) {
  const full = Math.round(avg);
  return <span className="stars" title={`${avg} out of 5`} aria-label={`${avg} out of 5 stars from ${count} ratings`}>{'★'.repeat(full)}<i>{'★'.repeat(5 - full)}</i> <small>{avg} ({count})</small></span>;
}

export const WHATSAPP_NUMBER = '260976392848';
const BOOKING_TEMPLATE = `Hello Quick Connect Zambia, I would like to book a service provider.

Full name:
Phone number:
Service needed (e.g. plumber, driver, domestic help):
Town and area / landmark:
What I need done:
Date and time (or "today / urgent"):`;

// Shown instead of a dead end when the server is down or being updated: clients can still reach the dispatch desk
export function Outage({ compact = false }) {
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(BOOKING_TEMPLATE)}`;
  return (
    <div className={`outage${compact ? ' compact' : ''}`} role="alert">
      <strong>We are updating Quick Connect Zambia right now.</strong>
      <p>You can still book. Tap the button, fill in the short message that opens in WhatsApp, and our dispatch desk will connect you with a provider. Please try the website again in a few minutes.</p>
      <a className="btn btn-wa btn-lg" href={href} target="_blank" rel="noreferrer">💬 Book via WhatsApp</a>
      <small>Or call <a href="tel:0976392848">0976 392 848</a>. The K5 booking fee is arranged with our team. Site not loading on your phone? <a href="#check">Test my connection</a>.</small>
    </div>
  );
}
