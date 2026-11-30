import React, { useState } from 'react';
import { api, money } from '../api.js';
import { Field } from '../components.jsx';

export default function Subscribe({ meta }) {
  const [tier, setTier] = useState('standard');
  const [months, setMonths] = useState(1);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const t = meta.tiers.find((x) => x.id === tier);

  async function pay(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const { link } = await api.paySubscription({ phone, tier, months: Number(months), email: email || undefined });
      location.href = link;
    } catch (e2) { setErr(e2.status === 503 ? 'Online payment is not available yet. Please contact QCZ to pay by mobile money.' : e2.message); setBusy(false); }
  }

  return (
    <div className="container">
      <div className="page-head">
        <h1>Provider plans</h1>
        <p>Subscribe to stay visible in the directory and receive confirmed leads. QCZ takes no cut of your job price: clients pay you directly.</p>
      </div>

      <div className="grid tiers">
        {meta.tiers.map((x) => (
          <button key={x.id} type="button" className={`tier-card ${tier === x.id ? 'on' : ''} ${x.id === 'standard' ? 'popular' : ''}`} onClick={() => setTier(x.id)}>
            {x.id === 'standard' && <span className="pop">Most popular</span>}
            <h3>{x.name}</h3>
            <div className="price">{money(x.monthly)}<small>/month</small></div>
            <ul>{x.perks.map((p) => <li key={p}>{p}</li>)}</ul>
          </button>
        ))}
      </div>

      <form className="card form narrow-card" onSubmit={pay}>
        <h3>Pay your subscription</h3>
        <p className="muted">For verified providers. Not verified yet? <a href="#provider">Join as a provider</a> first and we will confirm you.</p>
        <Field label="Phone number you registered with" required>
          <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="097XXXXXXX" required />
        </Field>
        <Field label="Months">
          <select value={months} onChange={(e) => setMonths(e.target.value)}>{meta.months.map((m) => <option key={m} value={m}>{m} month{m > 1 ? 's' : ''}</option>)}</select>
        </Field>
        <Field label="Email for your receipt (optional)">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <p className="total">{t.name} · {months} month{months > 1 ? 's' : ''} = <strong>{money(t.monthly * months)}</strong></p>
        {err && <p className="error">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Opening secure checkout…' : `Pay ${money(t.monthly * months)}`}</button>
        <small className="muted">You will be taken to Flutterwave to pay by mobile money or card. Your subscription is extended automatically.</small>
      </form>
    </div>
  );
}
