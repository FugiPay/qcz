import React, { useState, useEffect } from 'react';
import { api, money } from '../api.js';

const TABS = [{ id: 'clients', label: 'Clients' }, { id: 'providers', label: 'Providers' }, { id: 'hours', label: 'Hours & Corporate' }];

// Services and towns come from the staff dashboard, so this answer never goes out of date.
function coverage(meta) {
  if (!meta) return ['We cover several service categories across Zambia. Open the Request page to see the full list.'];
  const cats = meta.categories;
  const subs = cats.reduce((n, c) => n + c.services.length, 0);
  const towns = meta.towns.filter((t) => t.status === 'active').map((t) => t.name);
  const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || 'selected towns');
  return [
    `We cover ${cats.length} main categories (${subs} sub-services):`,
    ...cats.map((c, i) => `${String(i + 1).padStart(2, '0')}. ${c.name}: ${c.services.join(', ')}`),
    `Active in ${list(towns)}${meta.towns.some((t) => t.status === 'coming_soon') ? ', with more towns launching soon!' : '.'}`,
  ];
}

export default function Faq({ meta }) {
  const [tab, setTab] = useState('clients');
  const [open, setOpen] = useState(null);
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api.faq().then(setItems).catch(() => setFailed(true)); }, []);
  const fee = money(meta?.billing?.bookingFee ?? 5);
  const fill = (t) => String(t).replaceAll('{{fee}}', fee);
  const cur = (items || []).filter((i) => i.tab === tab);
  const body = (a) => (a.trim() === '{{coverage}}' ? coverage(meta) : fill(a).split('\n'));
  return (
    <div className="container narrow faq">
      <div className="page-head"><h1>FAQs &amp; Help</h1><p>Quick answers about requests, payments, providers and our hours.</p></div>
      <div className="seg" role="tablist">
        {TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); setOpen(null); }}>{t.label}</button>)}
      </div>
      {failed && <p className="alert">Could not load the answers right now. Please call or WhatsApp 0976 392 848.</p>}
      {!items && !failed && <p className="muted">Loading…</p>}
      <div className="acc">
        {cur.map((it, i) => (
          <div key={it.id} className={`acc-item${open === i ? ' open' : ''}`}>
            <button className="acc-q" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><span>{fill(it.q)}</span><b>{open === i ? '−' : '+'}</b></button>
            {open === i && <div className="acc-a">{body(it.a).map((l, k) => <p key={k} className={l.startsWith('• ') ? 'bul' : ''}>{l}</p>)}</div>}
          </div>
        ))}
      </div>
      <div className="note">
        <strong>Still need help?</strong>
        <p>Call or WhatsApp our Dispatch Desk on <a href="tel:0976392848">0976 392 848</a>, or <a href="#request">request a provider</a> any time.</p>
      </div>
    </div>
  );
}
