import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import ClientForm from './pages/ClientForm.jsx';
import ProviderForm from './pages/ProviderForm.jsx';
import Admin from './pages/Admin.jsx';

export default function App() {
  const [page, setPage] = useState(location.hash.replace('#', '') || 'home');
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.meta().then(setMeta).catch(() => setErr('Cannot reach the server. Please try again.'));
    const onHash = () => setPage(location.hash.replace('#', '') || 'home');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (p) => { location.hash = p; };

  return (
    <>
      <header className="nav">
        <a href="#home" className="brand">Quick Connect <span>Zambia</span></a>
        <nav>
          <a href="#client">Find an artisan</a>
          <a href="#provider">Join as artisan</a>
        </nav>
      </header>
      <main>
        {err && <p className="error">{err}</p>}
        {page === 'home' && (
          <section className="hero">
            <h1>Your link to verified service providers in Mazabuka</h1>
            <p>No fee for clients. Agree the price with the provider and pay them directly. We connect you within 30 minutes during working hours.</p>
            <div className="cta">
              <button onClick={() => go('client')}>I need an artisan</button>
              <button className="secondary" onClick={() => go('provider')}>I am an artisan</button>
            </div>
            <p className="small">Call / WhatsApp 0976392848 · Sun–Thu 08:00–17:00 · Fri 08:00–14:00 · Sat off</p>
          </section>
        )}
        {meta && page === 'client' && <ClientForm meta={meta} />}
        {meta && page === 'provider' && <ProviderForm meta={meta} />}
        {meta && page === 'admin' && <Admin meta={meta} />}
      </main>
    </>
  );
}
