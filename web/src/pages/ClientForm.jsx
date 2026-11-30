import React, { useState } from 'react';
import { api } from '../api.js';
import { Field, Section, Success } from '../components.jsx';

const empty = { fullName: '', phone: '', area: '', areaOther: '', landmark: '', service: '', description: '', when: '', budget: '' };

export default function ClientForm({ meta, prefill = {} }) {
  const [f, setF] = useState({ ...empty, service: meta.services.includes(prefill.service) ? prefill.service : '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const area = f.area === '__other' ? f.areaOther : f.area;
      const res = await api.createRequest({ ...f, area });
      setDone(res.message); setF(empty);
    } catch (err) {
      setErrors(err.errors || { form: err.message });
    } finally { setBusy(false); }
  }

  if (done) return <Success message={done} onAgain={() => setDone('')} />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>Request a provider</h2>
      <p className="muted">Tell us what you need in Mazabuka and we will connect you to a verified provider. QCZ does not charge you, and your name and phone number are only shared with your matched provider.</p>
      {errors.form && <p className="error">{errors.form}</p>}
      <Section title="Your details">
      <Field label="Full name *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} placeholder="Mary Phiri" /></Field>
      <Field label="Phone (WhatsApp / Call) *" hint="We will call this number to confirm your request" error={errors.phone}>
        <input inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="0976 000 000" />
      </Field>
      </Section>
      <Section title="Where is the job?">
      <Field label="Area in Mazabuka *" error={errors.area}>
        <select value={f.area} onChange={set('area')}>
          <option value="">Choose…</option>
          {meta.areas.map((a) => <option key={a}>{a}</option>)}
          <option value="__other">Other…</option>
        </select>
        {f.area === '__other' && <input value={f.areaOther} onChange={set('areaOther')} placeholder="Type your area" />}
      </Field>
      <Field label="Exact location / landmark (optional)"><input value={f.landmark} onChange={set('landmark')} placeholder="Near Shoprite, House 12" /></Field>
      </Section>
      <Section title="The job">
      <Field label="Service needed *" error={errors.service}>
        <select value={f.service} onChange={set('service')}>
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
