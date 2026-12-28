import React, { useEffect, useState } from 'react';
import { api, money, savedCity, saveCity, waLink } from './api.js';
import Check from './pages/Check.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import { Logo, QueueBanner, TermsLink, Outage } from './components.jsx';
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

const CLIENT_STEPS = (fee) => [
  ['Tell us what you need', 'Choose a service line and sub-service, say where you are, and describe the job.'],
  [fee > 0 ? `Pay the K${fee} booking fee` : 'Submit your request', fee > 0 ? `Pay by Mobile Money (MTN, Airtel, Zamtel) or the phone menu (USSD) to submit. If we cannot match you, the K${fee} stays as credit for your next request.` : 'There is no booking fee right now.'],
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

// The six shortcut cards on the homepage. Matched to the service lines by name, so renamed lines still show up.
const SHORTCUTS = [
  { re: /artisan|technician/i, name: 'Artisan', sub: 'Plumber, electrician, carpenter etc', icon: '🛠️' },
  { re: /domestic|home/i, name: 'Home Helps', sub: 'Maid, gardener, care giver etc', icon: '🏠' },
  { re: /property|rent|real estate/i, name: 'Rental & Property', sub: 'Houses, flats & plots for sale', icon: '🏢' },
  { re: /transport|ride/i, name: 'Transport', sub: 'Local and intercity transit', icon: '🚌' },
  { re: /errand|delivery|day work/i, name: 'Errands Runner / Day Work', sub: 'Grocery, spare parts runs / piece work', icon: '🏃' },
  { re: /hire|event|equipment/i, name: 'Hire & Events Equipment', sub: 'Catering dishes / portable toilets', icon: '🎪' },
];

function Home({ meta, go }) {
  const pilot = meta.towns.find((t) => /mazabuka/i.test(t.name))?.name || '';
  const [town, setTown] = useState(savedCity() || pilot);
  const pick = (v) => { setTown(v); saveCity(v); };
  const fee = Number(meta.billing.bookingFee);
  const cards = SHORTCUTS.map((sc) => ({ ...sc, line: meta.categories.find((c) => sc.re.test(c.name)) })).filter((c) => c.line);
  const withCity = town ? `&city=${encodeURIComponent(town)}` : '';
  return (
    <>
      <div className="town-bar">
        <div className="container">
          <label className="town-label"><span className="town-title"><span className="pin" aria-hidden="true">📍</span> Select Town</span>
            <select value={town} onChange={(e) => pick(e.target.value)} aria-label="Select town">
              <option value="">All towns (Lusaka, Mazabuka &amp; expansion)</option>
              {meta.towns.map((t) => <option key={t._id} value={t.name}>{t.name}{t.status === 'coming_soon' ? ' (launching soon)' : ''}</option>)}
            </select>
          </label>
        </div>
      </div>
      <QueueBanner />
      <section className="hero">
        <div className="container hero-inner">
          <h1>Find verified service providers you can trust.</h1>
          <p className="lead">Do you need a vetted service provider? Get connected today.</p>
          <p className="lead small">{TARGET_NOTICE}</p>
          <div className="cta2">
            <div className="cta2-col">
              <button className="btn btn-accent btn-lg" onClick={() => go(`request${town ? `?city=${encodeURIComponent(town)}` : ''}`)}>Request a Provider <span aria-hidden="true">→</span></button>
              <small>Tell us what you need</small>
            </div>
            <div className="cta2-col">
              <button className="btn btn-outline-light btn-lg" onClick={() => go(`browse${town ? `?city=${encodeURIComponent(town)}` : ''}`)}>🔍 Browse Providers</button>
              <small>Explore all verified pros</small>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="section-title">Our Services</h2>
          <p className="muted tap-hint">Tap a category to request directly</p>
          <div className="services-grid">
            {cards.map((c) => (
              <button key={c.line.id} className="svc" onClick={() => go(`request?category=${c.line.id}${withCity}`)}>
                <span className="svc-icon" aria-hidden="true">{c.icon}</span>
                <span className="svc-text"><strong>{c.name}</strong><small>{c.sub}</small></span>
              </button>
            ))}
          </div>
          <div className="fee-banner">
            <strong>{fee > 0 ? `Client Booking Fee: ${money(fee)} via Mobile Money (MTN, Airtel, Zamtel)` : 'No booking fee today'}</strong>
            {fee > 0 && <span> • Before final submission</span>}
            <div className="secure">🔒 Secure Mobile Money Checkout</div>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="grid two">
            <Steps title="For clients" steps={CLIENT_STEPS(fee)} action="Request a provider" onClick={() => go('request')} />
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
  const reset = page === 'reset'; // password reset link, works without the API data
  const check = page === 'check'; // connection test, works without the API
  const ratePath = location.pathname.match(/^\/rate\/([A-Za-z0-9_-]+)/);
  const rate = page === 'rate' || !!ratePath; // private rating link, works without the directory data

  useEffect(() => {
    api.meta().then((m) => (Array.isArray(m.towns) && Number.isFinite(Number(m.billing?.bookingFee)) ? setMeta(m) : setErr('down'))).catch(() => setErr('down'));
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
        {err && !privacy && !rate && !faq && !check && !reset && <div className="container narrow"><Outage /></div>}
        {reset && !privacy && !payResult && <ResetPassword token={query.get('t') || ''} />}
        {check && !privacy && !payResult && <Check />}
        {meta && payResult && !privacy && <PayResult meta={meta} />}
        {privacy && <Privacy />}
        {faq && !privacy && !payResult && <Faq meta={meta} />}
        {rate && !privacy && !payResult && <Rate token={ratePath?.[1] || query.get('t') || ''} />}
        {meta && !payResult && !privacy && !check && page === 'home' && <Home meta={meta} go={go} />}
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
            {(meta?.contact?.phones || [{ label: '', number: '0976 392 848', call: true, whatsapp: true }]).map((p, i) => (
              <p key={p.id || i}>{p.label ? `${p.label}: ` : ''}{p.call !== false ? <a href={`tel:${p.number.replace(/\s/g, '')}`}>{p.number}</a> : p.number}{p.whatsapp !== false && <> · <a href={waLink(p.number)} target="_blank" rel="noreferrer">WhatsApp</a></>}</p>
            ))}
            {meta?.contact?.email && <p>Email: <a href={`mailto:${meta.contact.email}`}>{meta.contact.email}</a></p>}
          </div>
        </div>
      </footer>
    </>
  );
}
