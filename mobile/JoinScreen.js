import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from './api';
import { Field, Input, Select, Button, Check } from './ui';

const empty = { category: '', services: [], fullName: '', businessName: '', phone: '', whatsapp: '', area: '', details: '', experienceYears: '', nrc: '', consentPublic: false };

export default function JoinScreen({ meta }) {
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const cat = meta.categories.find((c) => c.id === f.category);
  const toggle = (sv) => setF((p) => ({ ...p, services: p.services.includes(sv) ? p.services.filter((x) => x !== sv) : [...p.services, sv] }));

  async function submit() {
    setBusy(true); setErrors({});
    try {
      const res = await api.createListing(f);
      setDone(res.message); setF(empty);
    } catch (e) {
      setErrors(e.errors || { form: e.message || 'Network error' });
    } finally { setBusy(false); }
  }

  if (done)
    return (
      <View>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Thank you!</Text>
        <Text style={{ marginBottom: 12 }}>{done}</Text>
        <Button title="Submit another" onPress={() => setDone('')} />
      </View>
    );

  return (
    <View>
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>List yourself</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 12 }}>Tell people what you offer and how to reach you. We review each listing before it goes live. Your name, phone number and details will be shown publicly.</Text>
      {errors.form ? <Text style={{ color: '#b42318' }}>{errors.form}</Text> : null}
      <Field label="Category *" error={errors.category}>
        <Select
          value={cat ? cat.name : ''}
          onChange={(name) => setF((p) => ({ ...p, category: meta.categories.find((c) => c.name === name)?.id || '', services: [] }))}
          options={meta.categories.map((c) => c.name)}
        />
      </Field>
      {cat ? (
        <Field label="Services *" hint="Tick everything you offer" error={errors.services}>
          {cat.services.map((sv) => <Check key={sv} label={sv} checked={f.services.includes(sv)} onPress={() => toggle(sv)} />)}
        </Field>
      ) : null}
      <Field label="Details (optional)" hint="Rates, availability, travel days and times"><Input multiline numberOfLines={3} maxLength={400} value={f.details} onChangeText={set('details')} placeholder="e.g. Leaving Mazabuka every Friday 06:00, 4 seats" /></Field>
      <Field label="Full name *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} /></Field>
      <Field label="Business / trading name (optional)"><Input value={f.businessName} onChangeText={set('businessName')} /></Field>
      <Field label="Where are you based? *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="e.g. Kaonga, Mazabuka" /></Field>
      <Field label="Years of experience (optional)"><Input keyboardType="number-pad" value={f.experienceYears} onChangeText={set('experienceYears')} /></Field>
      <Field label="Phone number *" hint="Shown on your listing" error={errors.phone}><Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} placeholder="0976 000 000" /></Field>
      <Field label="WhatsApp number (optional)" hint="If different from your phone" error={errors.whatsapp}><Input keyboardType="phone-pad" value={f.whatsapp} onChangeText={set('whatsapp')} /></Field>
      <Field label="NRC number (optional)" hint="Helps us verify you. Never shown publicly."><Input value={f.nrc} onChangeText={set('nrc')} /></Field>
      <Check label="I agree that my name, phone number and details will be shown publicly in the QCZ directory. QCZ lists people but does not employ or guarantee them." checked={f.consentPublic} onPress={() => set('consentPublic')(!f.consentPublic)} />
      {errors.consentPublic ? <Text style={{ color: '#b42318' }}>{errors.consentPublic}</Text> : null}
      <Button title={busy ? 'Sending…' : 'Submit my listing'} onPress={submit} disabled={busy} />
    </View>
  );
}
