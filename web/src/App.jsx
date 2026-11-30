import React, { useEffect, useState } from 'react';
import { api, money } from './api.js';
import Browse from './pages/Browse.jsx';
import ClientForm from './pages/ClientForm.jsx';
import ProviderForm from './pages/ProviderForm.jsx';
import Subscribe from './pages/Subscribe.jsx';
import PayResult from './pages/PayResult.jsx';
import Admin from './pages/Admin.jsx';

const CLIENT_STEPS = [
  ['Tell us what you need', 'Choose a category and service, say where you are, and describe the job.'],
  ['We confirm by phone', 'We call to confirm the details and find an active provider near you.'],
  ['Get connected', 'We connect you and share the details. You agree the price and pay the provider directly.'],
];
const PROVIDER_STEPS = [
  ['Join and get verified', 'Sign up once with your details. We verify you before sending any lead.'],
  ['Receive confirmed leads', 'We call to confirm you are active, then send you the client details.'],
  ['Do the job, get paid', 'Clients pay you directly. QCZ takes no cut of your job price.'],
];

function Steps({ title, steps, action, onClick }) {
  return (
    <div className="panel">
      <h3>{title}</h3>
      <ol className="steps">
        {steps.map(([t, d], i) => (
          <li key={t}><span className="num">{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></li>
        ))}
      </ol>
      <button className="btn" onClick={onClick}>{action}</button>
    </div>
  );
}

function Home({ meta, go }) {
  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <span className="pill">Your local directory</span>
          <h1>Find people you can trust, connected in 30 minutes.</h1>
          <p className="lead">
            Artisans, maids and garden boys, errand runners, rides to Lusaka, and people who handle houses and apartments. Verified providers, matched to what you need.
          </p>
          <div className="cta">
            <button className="btn btn-accent btn-lg" onClick={() => go('browse')}>Browse the directory</button>
            <button className="btn btn-ghost btn-lg" onClick={() => go('request')}>Request a provider</button>
          </div>
          <ul className="trust">
            <li>✔ Verified providers</li>
            <li>✔ {money(meta.billing.connectionFee)} once-off connection fee, only if we connect you</li>
            <li>✔ Pay the provider directly</li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="section-title">What are you looking for?</h2>
          <div className="grid services">
            {meta.categories.map((c) => (
              <button key={c.id} className="service big" onClick={() => go(`browse?category=${c.id}`)}>
                <span className="service-icon">{c.icon}</span>
                <span><strong>{c.name}</strong><small>{c.blurb}</small></span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="grid two">
            <Steps title="For clients" steps={CLIENT_STEPS} action="Request a provider" onClick={() => go('request')} />
            <Steps title="For providers" steps={PROVIDER_STEPS} action="Join Quick Connect Zambia" onClick={() => go('provider')} />
          </div>
        </div>
      </section>
    </>
  );
}

export default function App() {
  const [hash, setHash] = useState(location.hash.replace('#', '') || 'home');
  const [page, queryStr = ''] = hash.split('?');
  const query = new URLSearchParams(queryStr);
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(false);
  const payResult = location.pathname.startsWith('/pay-result');

  useEffect(() => {
    api.meta().then(setMeta).catch(() => setErr('Cannot reach the server. Please try again shortly.'));
    const onHash = () => { setOpen(false); setHash(location.hash.replace('#', '') || 'home'); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (p) => { location.hash = p; };
  const link = (p, label) => <a href={`#${p}`} className={page === p ? 'active' : ''}>{label}</a>;

  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <a href="#home" className="brand"><span className="logo">Q</span><span className="brand-text">Quick Connect <b>Zambia</b></span></a>
          <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><span /><span /><span /></button>
          <nav className={open ? 'open' : ''}>
            {link('browse', 'Browse')}
            {link('request', 'Request')}
            {link('provider', 'Join as provider')}
            {link('subscribe', 'Plans')}
          </nav>
        </div>
      </header>

      <main>
        {err && <div className="container"><p className="alert">{err}</p></div>}
        {meta && payResult && <PayResult meta={meta} />}
        {meta && !payResult && page === 'home' && <Home meta={meta} go={go} />}
        {meta && !payResult && page === 'browse' && <div className="container"><Browse key={hash} meta={meta} initialCategory={query.get('category') || ''} go={go} /></div>}
        {meta && !payResult && page === 'request' && (
          <div className="container narrow">
            <ClientForm key={hash} meta={meta} prefill={{ service: query.get('service') || '', provider: query.get('provider') || '', providerName: query.get('name') || '', city: query.get('city') || '' }} />
          </div>
        )}
        {meta && !payResult && page === 'provider' && <div className="container narrow"><ProviderForm meta={meta} /></div>}
        {meta && !payResult && page === 'subscribe' && <Subscribe meta={meta} />}
        {meta && !payResult && page === 'admin' && <div className="container"><Admin meta={meta} /></div>}
        {!meta && !err && <p className="center muted">Loading…</p>}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>Quick Connect Zambia</strong>
            <p>QCZ is a connector, not an employer. We list and connect people but do not employ, supervise or guarantee them. Agree prices and terms directly, and take sensible precautions.</p>
          </div>
          <div>
            <strong>Contact</strong>
            <p>Call / WhatsApp <a href="tel:0976392848">0976 392 848</a></p>
            <p>Sun–Thu 08:00–17:00 · Fri 08:00–14:00 · Sat off</p>
            <p><a href="#admin" className="muted">Staff login</a></p>
          </div>
        </div>
      </footer>
    </>
  );
}
