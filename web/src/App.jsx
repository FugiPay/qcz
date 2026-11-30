import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import ClientForm from './pages/ClientForm.jsx';
import ProviderForm from './pages/ProviderForm.jsx';
import Admin from './pages/Admin.jsx';
import Artisans from './pages/Artisans.jsx';

const ICONS = {
  'Plumbing & Pipefitting': '🚰',
  'Electrical and Wiring': '💡',
  'Appliance / Fridge / AC': '❄️',
  'Carpentry & Joining': '🪚',
  'Welding & Fabrication': '🔥',
  'Solar & Backup Power': '☀️',
  'Painting & Tiling': '🎨',
  'General Handyman': '🛠️',
};

const CLIENT_STEPS = [
  ['Tell us what you need', 'Choose the service, your area and describe the job in a few words.'],
  ['We confirm by phone', 'We call to confirm the details and find an active provider near you.'],
  ['Get connected', 'Your matched provider contacts you. Agree the price and pay them directly.'],
];
const PROVIDER_STEPS = [
  ['Join and get verified', 'Sign up once with your details. We verify you before sending any lead.'],
  ['Receive confirmed leads', 'We call to confirm you are available, then send the client details.'],
  ['Do the job, get paid', 'Clients pay you directly. You only pay QCZ for confirmed leads.'],
];

function Home({ meta, go }) {
  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <span className="pill">Serving Zambia</span>
          <h1>Trusted artisans, connected in 30 minutes.</h1>
          <p className="lead">
            Plumbers, electricians, carpenters, welders and more. Verified providers matched to your job, with no fee for clients.
          </p>
          <div className="cta">
            <button className="btn btn-accent btn-lg" onClick={() => go('artisans')}>Browse artisans</button>
            <button className="btn btn-ghost btn-lg" onClick={() => go('client')}>Request a provider</button>
            <button className="btn btn-ghost btn-lg" onClick={() => go('provider')}>Join as an artisan</button>
          </div>
          <ul className="trust">
            <li>✔ Free for clients</li>
            <li>✔ Verified providers</li>
            <li>✔ Pay the provider directly</li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="section-title">Services we connect you to</h2>
          <div className="grid services">
            {meta.services.map((s) => (
              <button key={s} className="service" onClick={() => go('client')}>
                <span className="service-icon">{ICONS[s] || '🔧'}</span>
                <span>{s}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="grid two">
            <Steps title="For clients" steps={CLIENT_STEPS} action="Request a provider" onClick={() => go('client')} />
            <Steps title="For artisans" steps={PROVIDER_STEPS} action="Join Quick Connect Zambia" onClick={() => go('provider')} />
          </div>
        </div>
      </section>
    </>
  );
}

function Steps({ title, steps, action, onClick }) {
  return (
    <div className="panel">
      <h3>{title}</h3>
      <ol className="steps">
        {steps.map(([t, d], i) => (
          <li key={t}>
            <span className="num">{i + 1}</span>
            <div><strong>{t}</strong><p>{d}</p></div>
          </li>
        ))}
      </ol>
      <button className="btn" onClick={onClick}>{action}</button>
    </div>
  );
}

export default function App() {
  const [hash, setHash] = useState(location.hash.replace('#', '') || 'home');
  const [path, queryStr = ''] = hash.split('?');
  const page = path;
  const query = new URLSearchParams(queryStr);
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.meta().then(setMeta).catch(() => setErr('Cannot reach the server. Please try again shortly.'));
    const onHash = () => { setHash(location.hash.replace('#', '') || 'home'); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (p) => { location.hash = p; };
  const link = (p, label) => <a href={`#${p}`} className={page === p ? 'active' : ''}>{label}</a>;

  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <a href="#home" className="brand"><span className="logo">Q</span>Quick Connect <b>Zambia</b></a>
          <nav>
            {link('artisans', 'Browse artisans')}
            {link('client', 'Request a provider')}
            {link('provider', 'Join as artisan')}
          </nav>
        </div>
      </header>

      <main>
        {err && <div className="container"><p className="alert">{err}</p></div>}
        {meta && page === 'home' && <Home meta={meta} go={go} />}
        {meta && page === 'artisans' && <div className="container"><Artisans meta={meta} go={go} /></div>}
        {meta && page === 'client' && <div className="container narrow"><ClientForm key={hash} meta={meta} prefill={{ service: query.get('service') || '', provider: query.get('provider') || '', providerName: query.get('name') || '' }} /></div>}
        {meta && page === 'provider' && <div className="container narrow"><ProviderForm meta={meta} /></div>}
        {meta && page === 'admin' && <div className="container"><Admin meta={meta} /></div>}
        {!meta && !err && <p className="center muted">Loading…</p>}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>Quick Connect Zambia</strong>
            <p>QCZ is a connector, not an employer. Clients pay providers directly.</p>
          </div>
          <div>
            <strong>Contact</strong>
            <p>Call / WhatsApp <a href="tel:0976392848">0976 392 848</a></p>
            <p>Sun–Thu 08:00–17:00 · Fri 08:00–14:00 · Sat off</p>
          </div>
        </div>
      </footer>
    </>
  );
}
