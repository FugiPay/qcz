import React, { useState } from 'react';
import { api, money, savedCity, saveCity } from '../api.js';
import { UssdSteps } from './UssdSteps.jsx';
import { Field, Section, Success, QueueBanner, TermsLink, DynamicField, Outage } from '../components.jsx';
import { TARGET_NOTICE } from '../hours.js';

const empty = { fullName: '', phone: '', city: '', area: '', landmark: '', description: '', service: '', agreed: false };
const lineOf = (meta, service) => meta.categories.find((c) => c.services.includes(service))?.id || '';

export default function ClientForm({ meta, prefill = {} }) {
  const fee = money(meta.billing.bookingFee);
  const active = meta.towns.filter((t) => t.status === 'active');
  const [category, setCategory] = useState(prefill.category || lineOf(meta, prefill.service));
  const [f, setF] = useState({
    ...empty,
    service: prefill.service && lineOf(meta, prefill.service) ? prefill.service : '',
    city: [prefill.city, savedCity()].find((c) => c && active.some((t) => t.name === c)) || '',
  });
  const [details, setDetails] = useState({});
  const [tasks, setTasks] = useState([]);
  const [other, setOther] = useState(false);
  const [payMethod, setPayMethod] = useState('online');
  const [manual, setManual] = useState(null);
  const [artisan, setArtisan] = useState(prefill.provider ? { id: prefill.provider, name: prefill.providerName || 'selected provider' } : null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [down, setDown] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const line = meta.categories.find((c) => c.id === category);
  const sub = line?.subServices.find((s) => s.name === f.service);
  const town = meta.towns.find((t) => t.name === f.city);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const { agreed, ...rest } = f;
      const res = await api.createRequest({ ...rest, category, details, quickTasks: tasks, payMethod, providerId: artisan?.id, agreedToTerms: agreed });
      saveCity(f.city);
      if (res.manual) { setManual(res); setBusy(false); return; }
      if (res.payUrl) { location.href = res.payUrl; return; } // secure Flutterwave checkout (mobile money or card)
      setDone(res.message); setF({ ...empty, city: f.city }); setDetails({}); setCategory(''); setArtisan(null); setTasks([]); setOther(false);
    } catch (err) {
      setErrors(err.errors || { form: err.down ? '' : err.message });
      setDown(!!err.down);
      setBusy(false);
    }
  }

  if (manual) return <UssdSteps meta={meta} res={manual} onDone={() => { setManual(null); setF({ ...empty, city: f.city }); setTasks([]); setOther(false); setCategory(''); }} />;
  if (done) return <Success message={done} onAgain={() => setDone('')} again="Make another request" />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>Request a Provider</h2>
      <p className="muted">Tell us what you need. {TARGET_NOTICE}</p>
      <QueueBanner />

      <div className="note fee">
        <strong>{fee} Client Connecting / Booking Fee</strong>
        <p>Paid via Mobile Money (MTN, Airtel, Zamtel) when you submit. Rolls over as credit if QCZ cannot match your request. Pay service fees directly to the provider.</p>
      </div>

      {artisan && (
        <div className="picked">
          <div><small>Requesting</small><strong>{artisan.name}</strong></div>
          <button type="button" className="link-btn" onClick={() => setArtisan(null)}>Choose differently</button>
        </div>
      )}

      <Section title="1. What do you need?">
        <Field label="Service category *" error={errors.category}>
          <select value={category} disabled={!!artisan} onChange={(e) => { setCategory(e.target.value); setF({ ...f, service: '' }); setDetails({}); setTasks([]); setOther(false); }}>
            <option value="">Choose a category…</option>
            {meta.categories.map((c, i) => <option key={c.id} value={c.id}>{String(i + 1).padStart(2, '0')}. {c.name}</option>)}
          </select>
        </Field>
        <Field label="Specific sub-service *" error={errors.service}>
          <select value={f.service} disabled={!line || !!artisan} onChange={set('service')}>
            <option value="">{line ? 'Choose a sub-service…' : 'Choose a category first'}</option>
            {line?.subServices.map((s, i) => <option key={s.name} value={s.name}>{i + 1}. {s.name}{s.hint ? ` (${s.hint})` : ''}</option>)}
          </select>
        </Field>
        {sub?.guide && <div className="note guide"><strong>Price guide</strong><p>{sub.guide}. This is only a guide: you agree the final price directly with the provider.</p></div>}
        {sub?.highlight && <div className="note"><strong>Early-morning pickup</strong><p>Pre-08:00 departures are handled by our After-Hours Transport &amp; Emergency Desk (T&amp;Cs apply). Choose Home / Gate pickup below.</p></div>}
        {sub?.boarding && town?.boardingMin != null && town?.boardingMax != null && (
          <div className="note"><strong>Boarding house rates in {town.name}</strong><p>Typically {money(town.boardingMin)} – {money(town.boardingMax)} per month.</p></div>
        )}
        {line?.fields.map((d) => <DynamicField key={d.key} def={d} value={details[d.key]} onChange={(v) => setDetails({ ...details, [d.key]: v })} error={errors[`details.${d.key}`]} />)}
        {!!line?.quickTasks?.length && (
          <div className="field">
            <span className="label">Quick select (tick what applies)</span>
            {line.quickTasks.map((t) => (
              <label key={t} className="check"><input type="checkbox" checked={tasks.includes(t)} onChange={() => setTasks(tasks.includes(t) ? tasks.filter((x) => x !== t) : [...tasks, t].slice(0, 4))} /><span>{t}</span></label>
            ))}
            <label className="check"><input type="checkbox" checked={other} onChange={(e) => setOther(e.target.checked)} /><span>Other (describe below)</span></label>
          </div>
        )}
        <Field label={`Describe what you need${!line?.quickTasks?.length || other || !tasks.length ? ' *' : ' (optional)'}`} error={errors.description}>
          <textarea rows={4} value={f.description} onChange={set('description')} placeholder={line?.placeholder || 'Tell us what you need, where, and any details that help.'} />
        </Field>
      </Section>

      <Section title="2. Location & timing">
        <Field label="Town / City *" error={errors.city}>
          <select value={f.city} onChange={set('city')}>
            <option value="">Choose your town…</option>
            {active.map((t) => <option key={t._id} value={t.name}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Area / Landmark *" error={errors.area}><input list="areas" value={f.area} onChange={set('area')} placeholder="e.g. Near the Main Market, House 12" /><datalist id="areas">{(town?.areas || []).map((a) => <option key={a} value={a} />)}</datalist></Field>
      </Section>

      <Section title="3. Your contact details">
        <Field label="Full name *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} placeholder="Mary Phiri" /></Field>
        <Field label="WhatsApp / call number *" error={errors.phone}><input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="0976 000 000" /></Field>
      </Section>

      {meta.ussd && (
        <Section title="4. How will you pay the booking fee?">
          <label className="check"><input type="radio" name="pm" checked={payMethod === 'online'} onChange={() => setPayMethod('online')} /><span>Pay online now (mobile money or card)</span></label>
          <label className="check"><input type="radio" name="pm" checked={payMethod === 'ussd'} onChange={() => setPayMethod('ussd')} /><span>Pay by phone menu (USSD): works on any phone, including button phones</span></label>
        </Section>
      )}
      <label className="check terms">
        <input type="checkbox" checked={f.agreed} onChange={(e) => setF({ ...f, agreed: e.target.checked })} />
        <span>I have read and agree to the Quick Connect Zambia <TermsLink>Terms &amp; Conditions</TermsLink>, including the {fee} booking fee and direct payment to the service provider.</span>
      </label>
      {errors.agreedToTerms && <span className="error">{errors.agreedToTerms}</span>}
      {errors.providerId && <span className="error">{errors.providerId}</span>}
      {errors.form && <p className="alert">{errors.form}</p>}
      {down && <Outage compact />}
      <button className="btn btn-lg" disabled={busy || !f.agreed}>{busy ? 'Please wait…' : fee === money(0) ? 'Submit Request (no booking fee today)' : payMethod === 'ussd' ? 'Submit Request and show payment steps' : `Pay ${fee} via Mobile Money & Submit Request`}</button>
      <p className="muted small">QCZ is a connector, not an employer. Agree prices and terms directly with the provider and take sensible precautions.</p>
    </form>
  );
}
