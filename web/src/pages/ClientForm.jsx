import React, { useState } from 'react';
import { api } from '../api.js';
import { Field, Section, Success } from '../components.jsx';

const empty = { fullName: '', phone: '', area: '', landmark: '', service: '', description: '', when: '', budget: '' };

export default function ClientForm({ meta, prefill = {} }) {
  const [f, setF] = useState({ ...empty, service: meta.services.includes(prefill.service) ? prefill.service : '' });
  const [artisan, setArtisan] = useState(prefill.provider ? { id: prefill.provider, name: prefill.providerName || 'selected artisan' } : null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const res = await api.createRequest({ ...f, providerId: artisan?.id });
      setDone(res.message); setF(empty); setArtisan(null);
    } catch (err) {
      setErrors(err.errors || { form: err.message });
    } finally { setBusy(false); }
  }

  if (done) return <Success message={done} onAgain={() => setDone('')} />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>Request a provider</h2>
      <p className="muted">Tell us what you need and we will connect you to a verified provider. QCZ does not charge you, and your name and phone number are only shared with your matched provider.</p>
      {errors.form && <p className="error">{errors.form}</p>}
      {artisan && (
        <div className="picked">
          <div>
            <small>You are requesting</small>
            <strong>{artisan.name}</strong>
          </div>
          <button type="button" className="btn btn-light" onClick={() => setArtisan(null)}>Remove</button>
        </div>
      )}
      {errors.providerId && <p className="error">{errors.providerId}</p>}
      <Section title="Your details">
      <Field label="Full name *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} placeholder="Mary Phiri" /></Field>
      <Field label="Phone (WhatsApp / Call) *" hint="We will call this number to confirm your request" error={errors.phone}>
        <input inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="0976 000 000" />
      </Field>
      </Section>
      <Section title="Where is the job?">
      <Field label="Area / town *" error={errors.area}>
        <input value={f.area} onChange={set('area')} placeholder="e.g. Kabulonga, Lusaka" />
      </Field>
      <Field label="Exact location / landmark (optional)"><input value={f.landmark} onChange={set('landmark')} placeholder="Near the main market, House 12" /></Field>
      </Section>
      <Section title="The job">
      <Field label="Service needed *" error={errors.service}>
        <select value={f.service} onChange={set('service')} disabled={!!artisan}>
          <option value="">Choose…</option>
          {meta.services.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
      <Field label="Describe the job *" error={errors.description}>
        <textarea rows={3} value={f.description} onChange={set('description')} placeholder="Kitchen tap is leaking" />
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
      <button className="btn btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Submit request'}</button>
    </form>
  );
}
