import React, { useState } from 'react';
import { api } from '../api.js';
import { Field, Section, Success } from '../components.jsx';

const empty = { category: '', services: [], fullName: '', businessName: '', phone: '', whatsapp: '', area: '', details: '', experienceYears: '', nrc: '', consentPublic: false };

export default function Join({ meta }) {
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cat = meta.categories.find((c) => c.id === f.category);
  const toggle = (s) => setF({ ...f, services: f.services.includes(s) ? f.services.filter((x) => x !== s) : [...f.services, s] });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const res = await api.createListing(f);
      setDone(res.message); setF(empty);
    } catch (err) {
      setErrors(err.errors || { form: err.message });
    } finally { setBusy(false); }
  }

  if (done) return <Success message={done} onAgain={() => setDone('')} />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>List yourself in the directory</h2>
      <p className="muted">Tell people what you offer and how to reach you. We review each listing before it goes live. Your name, phone number and details will be shown publicly.</p>
      {errors.form && <p className="error">{errors.form}</p>}

      <Section title="What do you offer?">
        <Field label="Category *" error={errors.category}>
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, services: [] })}>
            <option value="">Choose…</option>
            {meta.categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
        </Field>
        {cat && (
          <Field label="Services *" hint="Tick everything you offer" error={errors.services}>
            <div className="checks">
              {cat.services.map((s) => (
                <label key={s} className="check"><input type="checkbox" checked={f.services.includes(s)} onChange={() => toggle(s)} /> {s}</label>
              ))}
            </div>
          </Field>
        )}
        <Field label="Details (optional)" hint="Rates, availability, travel days and times, what makes you stand out" error={errors.details}>
          <textarea rows={3} maxLength={400} value={f.details} onChange={set('details')} placeholder="e.g. Leaving Mazabuka every Friday 06:00, 4 seats" />
        </Field>
      </Section>

      <Section title="About you">
        <Field label="Full name *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} /></Field>
        <Field label="Business / trading name (optional)"><input value={f.businessName} onChange={set('businessName')} /></Field>
        <Field label="Where are you based? *" error={errors.area}><input value={f.area} onChange={set('area')} placeholder="e.g. Kaonga, Mazabuka" /></Field>
        <Field label="Years of experience (optional)"><input type="number" min="0" value={f.experienceYears} onChange={set('experienceYears')} /></Field>
      </Section>

      <Section title="How to reach you">
        <Field label="Phone number *" hint="Shown on your listing" error={errors.phone}><input inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="0976 000 000" /></Field>
        <Field label="WhatsApp number (optional)" hint="If different from your phone number" error={errors.whatsapp}><input inputMode="tel" value={f.whatsapp} onChange={set('whatsapp')} /></Field>
        <Field label="NRC number (optional)" hint="Helps us verify you. Never shown publicly.">
          <input value={f.nrc} onChange={set('nrc')} />
        </Field>
      </Section>

      <label className="check terms">
        <input type="checkbox" checked={f.consentPublic} onChange={(e) => setF({ ...f, consentPublic: e.target.checked })} />
        I agree that my name, phone number and details will be shown publicly in the QCZ directory. I understand QCZ lists people but does not employ or guarantee them.
      </label>
      {errors.consentPublic && <span className="error">{errors.consentPublic}</span>}
      <button className="btn btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Submit my listing'}</button>
    </form>
  );
}
