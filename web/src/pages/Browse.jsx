import React, { useEffect, useState } from 'react';
import { api, photoUrl } from '../api.js';
import { Stars } from '../components.jsx';

const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function Browse({ meta, initialCategory, initialCity = '', go }) {
  const [category, setCategory] = useState(meta.categories.some((c) => c.id === initialCategory) ? initialCategory : '');
  const [service, setService] = useState('');
  const [q, setQ] = useState('');
  const [city, setCity] = useState(meta.towns.some((t) => t.name === initialCity) ? initialCity : ''); // default: All Towns
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const cat = meta.categories.find((c) => c.id === category);
  const catName = (id) => meta.categories.find((c) => c.id === id)?.name;
  const reqLink = (a, svc) => `request?category=${a.category}&service=${encodeURIComponent(svc)}&provider=${a.id}&name=${encodeURIComponent(a.businessName || a.fullName)}&city=${encodeURIComponent(a.city || '')}`;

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
          <button key={c.id} className={category === c.id ? 'on' : ''} onClick={() => setCategory(c.id)}>{c.icon} {String(meta.categories.indexOf(c) + 1).padStart(2, '0')}. {c.name}</button>
        ))}
      </div>

      <div className="filters">
        <select aria-label="Town" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">All Towns</option>
          {meta.towns.map((t) => <option key={t._id} value={t.name}>{t.name}{t.status === 'coming_soon' ? ' (launching soon)' : ''}</option>)}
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
          {city
            ? <p><strong>Launching Soon in {city}!</strong> Submit your request below and our dispatch desk will connect you.</p>
            : <p>Nobody is listed here yet.</p>}
          <button className="btn" onClick={() => go(`request?${cat ? `category=${cat.id}&` : ''}city=${encodeURIComponent(city)}`)}>{city ? 'Request a provider' : 'Request a provider anyway'}</button>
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
                </div>
              </div>
              <div className="chips">
                {a.services.map((s) => (
                  <button key={s} className="chip chip-btn" title={`Request ${name} for ${s}`} onClick={() => go(reqLink(a, s))}>{s}</button>
                ))}
              </div>
              {a.rating && <div className="rating-line"><Stars avg={a.rating.avg} count={a.rating.count} /></div>}
              {a.details && <p className="details">{a.details}</p>}
              {a.photos?.length > 0 && <div className="work-photos">{a.photos.map((id) => <a key={id} href={photoUrl(id)} target="_blank" rel="noreferrer"><img src={photoUrl(id)} alt={`Work by ${name}`} loading="lazy" /></a>)}</div>}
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
