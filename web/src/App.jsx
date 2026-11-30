import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import Browse from './pages/Browse.jsx';
import Join from './pages/Join.jsx';
import Admin from './pages/Admin.jsx';

const STEPS = [
  ['Browse the directory', 'Pick a category and find people near you who offer what you need.'],
  ['Call or WhatsApp', 'Contact them directly using the number on their listing.'],
  ['Agree and go', 'Agree the price and details between yourselves. It is that simple.'],
];

function Home({ meta, go }) {
  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <span className="pill">Your local directory</span>
          <h1>Find people you can call.</h1>
          <p className="lead">
            Artisans, maids and garden boys, errand runners, rides to Lusaka, and people who handle houses and apartments. Just people offering their services, and a phone number to reach them.
          </p>
          <div className="cta">
            <button className="btn btn-accent btn-lg" onClick={() => go('browse')}>Browse the directory</button>
            <button className="btn btn-ghost btn-lg" onClick={() => go('join')}>List yourself</button>
          </div>
          <ul className="trust">
            <li>✔ Call or WhatsApp directly</li>
            <li>✔ Listings reviewed by QCZ</li>
            <li>✔ Real people, real numbers</li>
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
            <div className="panel">
              <h3>How it works</h3>
              <ol className="steps">
                {STEPS.map(([t, d], i) => (
                  <li key={t}><span className="num">{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></li>
                ))}
              </ol>
            </div>
            <div className="panel">
              <h3>Offer a service?</h3>
              <p className="muted">Get found by people looking for exactly what you do. Add your name, what you offer, where you are and your phone number. We review every listing before it goes live.</p>
              <button className="btn" onClick={() => go('join')}>List yourself</button>
            </div>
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
          <a href="#home" className="brand"><span className="logo">Q</span><span className="brand-text">Quick Connect <b>Zambia</b></span></a>
          <nav>
            {link('browse', 'Browse')}
            {link('join', 'List yourself')}
          </nav>
        </div>
      </header>

      <main>
        {err && <div className="container"><p className="alert">{err}</p></div>}
        {meta && page === 'home' && <Home meta={meta} go={go} />}
        {meta && page === 'browse' && <div className="container"><Browse key={hash} meta={meta} initialCategory={query.get('category') || ''} go={go} /></div>}
        {meta && page === 'join' && <div className="container narrow"><Join meta={meta} /></div>}
        {meta && page === 'admin' && <div className="container"><Admin meta={meta} /></div>}
        {!meta && !err && <p className="center muted">Loading…</p>}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>Quick Connect Zambia</strong>
            <p>A directory of people offering services. QCZ lists people but does not employ, supervise or guarantee them. Agree prices and terms directly, and take sensible precautions.</p>
          </div>
          <div>
            <strong>Contact</strong>
            <p>Call / WhatsApp <a href="tel:0976392848">0976 392 848</a></p>
          </div>
        </div>
      </footer>
    </>
  );
}
