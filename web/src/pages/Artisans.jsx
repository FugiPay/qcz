import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function Artisans({ meta, go }) {
  const reqLink = (a, svc) => `client?service=${encodeURIComponent(svc)}&provider=${a.id}&name=${encodeURIComponent(a.businessName || a.fullName)}`;
  const [service, setService] = useState('');
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      api.artisans({ service, q }).then((l) => { setList(l); setErr(''); }).catch(() => setErr('Could not load artisans. Please try again.'));
    }, 250);
    return () => clearTimeout(t);
  }, [service, q]);

  return (
    <>
      <div className="page-head">
        <h1>Browse artisans</h1>
        <p>These providers are verified by QCZ. To protect them and you, contact details are shared only after we confirm your request and match you.</p>
      </div>

      <div className="filters">
        <input className="search" placeholder="Search by name or area…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={service} onChange={(e) => setService(e.target.value)}>
          <option value="">All services</option>
          {meta.services.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {err && <p className="alert">{err}</p>}
      {!list && !err && <p className="center muted">Loading…</p>}
      {list && !list.length && (
        <div className="empty">
          <p>No verified artisans match yet.</p>
          <button className="btn" onClick={() => go('client' + (service ? `?service=${encodeURIComponent(service)}` : ''))}>Request a provider anyway</button>
        </div>
      )}
      <div className="grid artisans">
        {(list || []).map((a) => {
          const name = a.businessName || a.fullName;
          return (
            <article key={a.id} className="artisan">
              <div className="artisan-top">
                <div className="avatar">{initials(name)}</div>
                <div>
                  <h3>{name}</h3>
                  {a.businessName && <small>{a.fullName}</small>}
                  <span className="verified">✔ Verified</span>
                </div>
              </div>
              <div className="chips">
                {a.services.map((s) => (
                  <button key={s} className="chip chip-btn" title={`Request ${name} for ${s}`} onClick={() => go(reqLink(a, s))}>{s}</button>
                ))}
              </div>
              <div className="meta-line">
                <span>📍 {a.area}</span>
                {a.experienceYears ? <span>🛠 {a.experienceYears} yrs experience</span> : null}
              </div>
              <button className="btn" onClick={() => go(reqLink(a, a.services[0]))}>Request {name}</button>
            </article>
          );
        })}
      </div>
    </>
  );
}
