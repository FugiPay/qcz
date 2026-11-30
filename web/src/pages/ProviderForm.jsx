import React, { useState } from 'react';
import { api } from '../api.js';
import { Field, Section, Success } from '../components.jsx';

const empty = { fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', area: '', services: [], experienceYears: '', momoNumber: '', agreedToTerms: false };

export default function ProviderForm({ meta }) {
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (s) => setF({ ...f, services: f.services.includes(s) ? f.services.filter((x) => x !== s) : [...f.services, s] });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const res = await api.createProvider(f);
      setDone(res.message); setF(empty);
    } catch (err) {
      setErrors(err.errors || { form: err.message });
    } finally { setBusy(false); }
  }

  if (done) return <Success message={done} onAgain={() => setDone('')} />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>Join as a verified provider</h2>
      <p className="hint">QCZ is not an employer but a connector. You pay QCZ for confirmed leads only; clients pay you directly. No charge if there is no ACTIVE match; unused leads roll over; settlement via MoMo.</p>
      {errors.form && <p className="error">{errors.form}</p>}
      <Section title="Your details">
      <Field label="Full name *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} placeholder="John Banda" /></Field>
      <Field label="Business / trading name (optional)"><input value={f.businessName} onChange={set('businessName')} /></Field>
      <Field label="NRC number *" hint="For verification only. Not shared with clients." error={errors.nrc}><input value={f.nrc} onChange={set('nrc')} /></Field>
      <Field label="Primary WhatsApp number *" hint="We call this number for leads. Keep it on." error={errors.phone}><input inputMode="tel" value={f.phone} onChange={set('phone')} /></Field>
      <Field label="Alternative phone (optional)" error={errors.altPhone}><input inputMode="tel" value={f.altPhone} onChange={set('altPhone')} /></Field>
      <Field label="Where are you based in Mazabuka? *" error={errors.area}><input value={f.area} onChange={set('area')} placeholder="Kaonga, Town Centre" /></Field>
      </Section>
      <Section title="Your work">
      <Field label="Services you offer *" error={errors.services}>
        <div className="checks">
          {meta.services.map((s) => (
            <label key={s} className="check"><input type="checkbox" checked={f.services.includes(s)} onChange={() => toggle(s)} /> {s}</label>
          ))}
        </div>
      </Field>
      <Field label="Years of experience (optional)"><input type="number" min="0" value={f.experienceYears} onChange={set('experienceYears')} /></Field>
      <Field label="MoMo number for settlement (optional)"><input inputMode="tel" value={f.momoNumber} onChange={set('momoNumber')} /></Field>
      </Section>
      <label className="check terms">
        <input type="checkbox" checked={f.agreedToTerms} onChange={(e) => setF({ ...f, agreedToTerms: e.target.checked })} />
        I understand QCZ is a connector, not an employer, and I accept the lead payment rules.
      </label>
      {errors.agreedToTerms && <span className="error">{errors.agreedToTerms}</span>}
      <button className="btn btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Join Quick Connect Zambia'}</button>
    </form>
  );
}
