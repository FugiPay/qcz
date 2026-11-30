import React, { useEffect, useState } from 'react';
import { api, savedCity, saveCity } from '../api.js';

const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function Browse({ meta, initialCategory, go }) {
  const [category, setCategory] = useState(meta.categories.some((c) => c.id === initialCategory) ? initialCategory : '');
  const [service, setService] = useState('');
  const [q, setQ] = useState('');
  const [city, setCity] = useState(savedCity());
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const cat = meta.categories.find((c) => c.id === category);
  const catName = (id) => meta.categories.find((c) => c.id === id)?.name;
  const reqLink = (a, svc) => `request?service=${encodeURIComponent(svc)}&provider=${a.id}&name=${encodeURIComponent(a.businessName || a.fullName)}&city=${encodeURIComponent(a.city || '')}`;

  useEffect(() => { setService(''); }, [category]);
  useEffect(() => {
    const t = setTimeout(() => {
      api.providers({ category, service, q, city }).then((l) => { setList(l); setErr(''); }).catch(() => setErr('Could not load the directory. Please try again.'));
    }, 250);
    return () => clearTimeout(t);
  }, [category, service, q, city]);

  return (
    <>
      <div className="page-head">
        <h1>{cat ? cat.name : 'Browse the directory'}</h1>
        <p>{cat ? cat.blurb : 'Verified people offering services.'} Contact details are shared when QCZ connects you, so you deal with confirmed, active providers.</p>
      </div>

      <div className="catbar">
        <button className={!category ? 'on' : ''} onClick={() => setCategory('')}>All</button>
        {meta.categories.map((c) => (
          <button key={c.id} className={category === c.id ? 'on' : ''} onClick={() => setCategory(c.id)}>{c.icon} {c.name}</button>
        ))}
      </div>

      <div className="filters">
        <select aria-label="City" value={city} onChange={(e) => { setCity(e.target.value); saveCity(e.target.value); }}>
          <option value="">All cities</option>
          {meta.cities.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input className="search" placeholder="Search by name, area or details…" value={q} onChange={(e) => setQ(e.target.value)} />
        {cat && (
          <select value={service} onChange={(e) => setService(e.target.value)}>
            <option value="">All in {cat.name}</option>
            {cat.services.map((s) => <option key={s}>{s}</option>)}
          </select>
        )}
      </div>

      {err && <p className="alert">{err}</p>}
      {!list && !err && <p className="center muted">Loading…</p>}
      {list && !list.length && (
        <div className="empty">
          <p>Nobody is listed here yet.</p>
          <button className="btn" onClick={() => go('request')}>Request a provider anyway</button>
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
                  <span className="verified">✔ Verified · {catName(a.category)}</span>
                  {a.tier && a.tier !== 'basic' && <span className={`tier tier-${a.tier}`}>{a.tier === 'premium' ? '★ Premium' : 'Standard'}</span>}
                </div>
              </div>
              <div className="chips">
                {a.services.map((s) => (
                  <button key={s} className="chip chip-btn" title={`Request ${name} for ${s}`} onClick={() => go(reqLink(a, s))}>{s}</button>
                ))}
              </div>
              {a.details && <p className="details">{a.details}</p>}
              <div className="meta-line">
                <span>📍 {[a.area, a.city].filter(Boolean).join(', ')}</span>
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
