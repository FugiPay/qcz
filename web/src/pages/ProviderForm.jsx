import React, { useState } from 'react';
import { api } from '../api.js';
import { Field, Section, Success } from '../components.jsx';

const empty = { category: '', services: [], details: '', fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', city: '', area: '', experienceYears: '', momoNumber: '', agreedToTerms: false };

export default function ProviderForm({ meta }) {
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
      <p className="muted">Get found, and get confirmed clients sent to you, without chasing work. QCZ is a connector, not an employer.</p>
      <div className="note">
        <strong>How it works</strong>
        <ol>
          <li>You join and we verify you.</li>
          <li>A client requests a service near you.</li>
          <li>We call to confirm you are active and available, then send you the confirmed lead.</li>
          <li>You do the job. The client pays you directly. QCZ takes no cut of your job price.</li>
        </ol>
        Providers take a subscription. Once you are verified we will share the plans and how to pay by MoMo.
      </div>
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
        <Field label="Details (optional)" hint="Rates, availability, travel days and times, what makes you stand out">
          <textarea rows={3} maxLength={400} value={f.details} onChange={set('details')} placeholder="e.g. Leaving Mazabuka every Friday 06:00, 4 seats" />
        </Field>
      </Section>

      <Section title="Your details">
        <Field label="Full name *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} placeholder="John Banda" /></Field>
        <Field label="Business / trading name (optional)"><input value={f.businessName} onChange={set('businessName')} /></Field>
        <Field label="NRC number *" hint="For verification only. Not shared with clients." error={errors.nrc}><input value={f.nrc} onChange={set('nrc')} /></Field>
        <Field label="Primary WhatsApp number *" hint="We will call this number for leads. Keep it on." error={errors.phone}><input inputMode="tel" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Alternative phone (optional)" error={errors.altPhone}><input inputMode="tel" value={f.altPhone} onChange={set('altPhone')} /></Field>
        <Field label="City / town you are based in *" error={errors.city}>
          <select value={f.city} onChange={set('city')}>
            <option value="">Choose your city…</option>
            {meta.cities.map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        <Field label="Area / neighbourhood *" error={errors.area}><input value={f.area} onChange={set('area')} placeholder="e.g. Kaonga, Kabulonga, Riverside" /></Field>
        <Field label="Years of experience (optional)"><input type="number" min="0" value={f.experienceYears} onChange={set('experienceYears')} /></Field>
        <Field label="MoMo number (optional)" hint="For subscription payments and receipts"><input inputMode="tel" value={f.momoNumber} onChange={set('momoNumber')} /></Field>
      </Section>

      <label className="check terms">
        <input type="checkbox" checked={f.agreedToTerms} onChange={(e) => setF({ ...f, agreedToTerms: e.target.checked })} />
        I understand QCZ is a connector, not an employer, and I agree to the subscription terms once I am verified.
      </label>
      {errors.agreedToTerms && <span className="error">{errors.agreedToTerms}</span>}
      <button className="btn btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Join Quick Connect Zambia'}</button>
    </form>
  );
}
