import React, { useState } from 'react';
import { api, savedCity, saveCity, money } from '../api.js';
import { Field, Section, Success } from '../components.jsx';

const empty = { fullName: '', phone: '', city: '', area: '', landmark: '', service: '', description: '', when: '', budget: '' };
const catOf = (meta, service) => meta.categories.find((c) => c.services.includes(service))?.id || '';

export default function ClientForm({ meta, prefill = {} }) {
  const [category, setCategory] = useState(catOf(meta, prefill.service));
  const [f, setF] = useState({ ...empty, city: [prefill.city, savedCity()].find((c) => c && meta.cities.includes(c)) || '', service: prefill.service && catOf(meta, prefill.service) ? prefill.service : '' });
  const [artisan, setArtisan] = useState(prefill.provider ? { id: prefill.provider, name: prefill.providerName || 'selected provider' } : null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cat = meta.categories.find((c) => c.id === category);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const res = await api.createRequest({ ...f, providerId: artisan?.id });
      setDone(res.message); setF(empty); setCategory(''); setArtisan(null);
    } catch (err) {
      setErrors(err.errors || { form: err.message });
    } finally { setBusy(false); }
  }

  if (done) return <Success message={done} onAgain={() => setDone('')} />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>Request a provider</h2>
      <p className="muted">Tell us what you need and we will connect you to a verified provider. We call to confirm, and connect you within 30 minutes during working hours.</p>
      <p className="note">A once-off {money(meta.billing.connectionFee)} connection fee applies when we connect you to an active provider. No match, no charge. You agree the job price with the provider and pay them directly.</p>
      {errors.form && <p className="error">{errors.form}</p>}
      {artisan && (
        <div className="picked">
          <div><small>You are requesting</small><strong>{artisan.name}</strong></div>
          <button type="button" className="btn btn-light" onClick={() => setArtisan(null)}>Remove</button>
        </div>
      )}
      {errors.providerId && <p className="error">{errors.providerId}</p>}

      <Section title="What do you need?">
        <Field label="Category *">
          <select value={category} onChange={(e) => { setCategory(e.target.value); setF({ ...f, service: '' }); }} disabled={!!artisan}>
            <option value="">Choose…</option>
            {meta.categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
        </Field>
        <Field label="Service *" error={errors.service}>
          <select value={f.service} onChange={set('service')} disabled={!!artisan || !cat}>
            <option value="">{cat ? 'Choose…' : 'Choose a category first'}</option>
            {(cat?.services || []).map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Describe what you need *" error={errors.description}>
          <textarea rows={3} value={f.description} onChange={set('description')} placeholder="e.g. Kitchen tap is leaking, a seat to Lusaka on Friday, house help three days a week" />
        </Field>
        <Field label="When do you need it? *" error={errors.when}>
          <select value={f.when} onChange={set('when')}>
            <option value="">Choose…</option>
            {meta.when.map((w) => <option key={w}>{w}</option>)}
          </select>
        </Field>
        <Field label="Budget (optional)" hint="You agree the final price directly with the provider.">
          <select value={f.budget} onChange={set('budget')}>
            <option value="">Prefer not to say</option>
            {meta.budgets.map((b) => <option key={b}>{b}</option>)}
          </select>
        </Field>
      </Section>

      <Section title="Where?">
        <Field label="City / town *" error={errors.city}>
          <select value={f.city} onChange={(e) => { set('city')(e); saveCity(e.target.value); }}>
            <option value="">Choose your city…</option>
            {meta.cities.map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        <Field label="Area / neighbourhood *" error={errors.area}><input value={f.area} onChange={set('area')} placeholder="e.g. Kaonga, Kabulonga, Riverside" /></Field>
        <Field label="Exact location / landmark (optional)"><input value={f.landmark} onChange={set('landmark')} placeholder="Near the main market, House 12" /></Field>
      </Section>

      <Section title="Your details">
        <Field label="Full name *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} placeholder="Mary Phiri" /></Field>
        <Field label="Phone (WhatsApp / Call) *" hint="We will call this number to confirm your request. Only shared with your matched provider." error={errors.phone}>
          <input inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="0976 000 000" />
        </Field>
      </Section>

      <button className="btn btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Submit request'}</button>
    </form>
  );
}
