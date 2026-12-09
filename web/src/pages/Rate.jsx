import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

// Opened from the private link QCZ sends the client after a job: #rate?t=<token>
export default function Rate({ token }) {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [tags, setTags] = useState([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { api.rateInfo(token).then(setInfo).catch((e) => setErr(e.message)); }, [token]);

  async function send(e) {
    e.preventDefault();
    if (!stars) return setErr('Tap a star to choose your rating');
    setBusy(true); setErr('');
    try { await api.rate(token, { stars, comment, tags }); setDone(true); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  return (
    <div className="container narrow">
      <div className="card rate-card">
        {!info && !err && <p className="muted center">Loading…</p>}
        {!info && err && <><h2>Rating link</h2><p className="alert">{err}</p></>}
        {info && (done || info.rated) ? (
          <><div className="tick">✓</div><h2>Thank you!</h2><p>{done ? 'Your rating helps us keep Quick Connect Zambia trustworthy.' : 'This job has already been rated.'}</p></>
        ) : info && (
          <form onSubmit={send}>
            <h2>How did it go?</h2>
            <p className="muted">Hi {info.client}, please rate <strong>{info.provider}</strong> for {info.service}.</p>
            <div className="star-pick" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= (hover || stars) ? 'on' : ''} onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)} onClick={() => setStars(n)}>★</button>
              ))}
            </div>
            <p className="center muted">{labels[hover || stars] || 'Tap a star'}</p>
            {!!info.tags?.length && (
              <div className="field"><span className="label">What went well? (optional)</span>
                <div className="tagpick">{info.tags.map((t) => (
                  <button type="button" key={t} className={tags.includes(t) ? 'on' : ''} aria-pressed={tags.includes(t)} onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}>{t}</button>
                ))}</div></div>
            )}
            <label className="field"><span className="label">Comment (optional)</span>
              <textarea rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Was the provider on time, polite and fair on price?" /></label>
            {err && <p className="alert">{err}</p>}
            <button className="btn btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Send rating'}</button>
            <p className="muted small">Only QCZ staff see your comment. Your phone number is never shown.</p>
          </form>
        )}
      </div>
    </div>
  );
}
