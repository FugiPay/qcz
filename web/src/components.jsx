import React from 'react';

export const Field = ({ label, hint, error, children }) => (
  <label className="field">
    <span className="label">{label}</span>
    {hint && <span className="hint">{hint}</span>}
    {children}
    {error && <span className="error">{error}</span>}
  </label>
);

export const Section = ({ title, children }) => (
  <fieldset className="section-box">
    <legend>{title}</legend>
    {children}
  </fieldset>
);

export const Success = ({ message, onAgain }) => (
  <div className="card success">
    <div className="tick">✓</div>
    <h2>Thank you!</h2>
    <p>{message}</p>
    <button className="btn" onClick={onAgain}>Submit another</button>
  </div>
);
