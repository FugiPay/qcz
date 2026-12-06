import React, { useEffect, useState } from 'react';
import { api, money, savedCity, saveCity } from './api.js';
import { Logo, QueueBanner, TermsLink } from './components.jsx';
import { HOURS_TEXT, TARGET_NOTICE } from './hours.js';
import Browse from './pages/Browse.jsx';
import ClientForm from './pages/ClientForm.jsx';
import ProviderForm from './pages/ProviderForm.jsx';
import Wallet from './pages/Wallet.jsx';
import PayResult from './pages/PayResult.jsx';
import Admin from './pages/Admin.jsx';
import Privacy from './pages/Privacy.jsx';
import Faq from './pages/Faq.jsx';
import Rate from './pages/Rate.jsx';

const CLIENT_STEPS = [
  ['Tell us what you need', 'Choose a service line and sub-service, say where you are, and describe the job.'],
  ['Pay the K5 booking fee', 'Pay by Mobile Money (MTN, Airtel, Zamtel) to submit. If we cannot match you, the K5 stays as credit for your next request.'],
  ['We connect you', 'We confirm by phone and connect you with a verified provider. You agree the price and pay the provider directly.'],
];
const PROVIDER_STEPS = [
  ['Join and verify online', 'Upload your NRC, a selfie holding it, your Mobile Money number and proof of your skill or assets.'],
  ['Top up your wallet', 'Pay only for confirmed leads. Prepaid balances and bundle leads never expire.'],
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
  const [town, setTown] = useState(savedCity());
  const pick = (v) => { setTown(v); saveCity(v); };
  return (
    <>
      <div className="town-bar">
        <div className="container">
          <label>📍 <span>Town</span>
            <select value={town} onChange={(e) => pick(e.target.value)} aria-label="Town filter">
              <option value="">All Towns (Lusaka, Mazabuka &amp; expansion)</option>
              {meta.towns.map((t) => <option key={t._id} value={t.name}>{t.name}{t.status === 'coming_soon' ? ' (launching soon)' : ''}</option>)}
            </select>
          </label>
        </div>
      </div>
      <QueueBanner />
      <section className="hero">
        <div className="container hero-inner">
          <h1>Find verified service providers you can trust.</h1>
          <p className="lead">{TARGET_NOTICE}</p>
          <div className="cta">
            <button className="btn btn-accent btn-lg" onClick={() => go('request')}>Request a Provider</button>
            <button className="btn btn-ghost btn-lg" onClick={() => go(`browse${town ? `?city=${encodeURIComponent(town)}` : ''}`)}>Browse Verified Directory</button>
          </div>
          <p className="fee-note"><strong>Client Booking Fee: {money(meta.billing.bookingFee)}</strong> via Mobile Money (MTN, Airtel, Zamtel) before final submission. Rolls over as credit if unmatched. Pay the service fee directly to the provider.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="section-title">What are you looking for?</h2>
          <div className="grid services">
            {meta.categories.map((c, i) => (
              <button key={c.id} className="service big" onClick={() => go(`browse?category=${c.id}${town ? `&city=${encodeURIComponent(town)}` : ''}`)}>
                <span className="service-icon">{c.icon}</span>
                <span><strong>{String(i + 1).padStart(2, '0')}. {c.name} ({c.services.length})</strong><small>{c.blurb}</small></span>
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
  const privacy = location.pathname === '/privacy' || page === 'privacy'; // works with or without the API
  const faq = page === 'faq';
  const rate = page === 'rate'; // private rating link, works without the directory data

  useEffect(() => {
    api.meta().then((m) => (Array.isArray(m.towns) && m.billing?.bookingFee ? setMeta(m) : setErr('The server is running the old version. Restart or redeploy the API from the new update, then refresh.'))).catch(() => setErr('Cannot reach the server. Please try again shortly.'));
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
          <a href="#home" className="brand"><Logo /></a>
          <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><span /><span /><span /></button>
          <nav className={open ? 'open' : ''}>
            {link('browse', 'Browse')}
            {link('request', 'Request')}
            {link('provider', 'Join as provider')}
            {link('wallet', 'Provider wallet')}
          </nav>
        </div>
      </header>

      {meta?.banner && !payResult && <div className="promo-banner"><div className="container">{meta.banner.text}</div></div>}

      <main>
        {err && !privacy && !rate && <div className="container"><p className="alert">{err}</p></div>}
        {meta && payResult && !privacy && <PayResult meta={meta} />}
        {privacy && <Privacy />}
        {faq && !privacy && !payResult && <Faq meta={meta} />}
        {rate && !privacy && !payResult && <Rate token={query.get('t') || ''} />}
        {meta && !payResult && !privacy && page === 'home' && <Home meta={meta} go={go} />}
        {meta && !payResult && !privacy && page === 'browse' && <div className="container"><Browse key={hash} meta={meta} initialCategory={query.get('category') || ''} initialCity={query.get('city') || ''} go={go} /></div>}
        {meta && !payResult && !privacy && page === 'request' && (
          <div className="container narrow">
            <ClientForm key={hash} meta={meta} prefill={{ category: query.get('category') || '', service: query.get('service') || '', provider: query.get('provider') || '', providerName: query.get('name') || '', city: query.get('city') || '' }} />
          </div>
        )}
        {meta && !payResult && !privacy && page === 'provider' && <div className="container narrow"><ProviderForm meta={meta} /></div>}
        {meta && !payResult && !privacy && page === 'wallet' && <Wallet meta={meta} />}
        {meta && !payResult && !privacy && page === 'admin' && <div className="container"><Admin meta={meta} reloadMeta={() => api.meta().then(setMeta).catch(() => {})} /></div>}
        {!meta && !err && !privacy && !faq && !rate && <p className="center muted">Loading…</p>}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>Quick Connect Zambia</strong>
            <p>QCZ is a connector, not an employer. We list and connect people but do not employ, supervise or guarantee them. Agree prices and terms directly, and take sensible precautions.</p>
            <p><TermsLink>Terms &amp; Conditions</TermsLink> · <a href="#privacy">Privacy Policy</a> · <a href="#faq">FAQs &amp; Help</a></p>
          </div>
          <div>
            <strong>Contact</strong>
            <p>Hours: {HOURS_TEXT}</p>
            <p>Call / WhatsApp: <a href="tel:0976392848">0976 392 848</a></p>
          </div>
        </div>
      </footer>
    </>
  );
}
