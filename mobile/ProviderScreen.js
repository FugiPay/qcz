import React, { useState } from 'react';
import { Text, View, Image, TouchableOpacity, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api, money, WEB_URL } from './api';
import { Field, Input, Select, Button, Check, TermsModal, Outage } from './ui';

const empty = { category: '', services: [], details: '', fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', city: '', area: '', experienceYears: '', momoNumber: '', momoNetwork: '', guarantorName: '', guarantorPhone: '', agreedToTerms: false, acceptedStrikePolicy: false };
const emptyWork = [];
const emptyKyc = { nrcFront: '', nrcBack: '', selfie: '', proof: [] };

// Photo slot: camera or library, resized and sent as a base64 data URL
function Photo({ label, hint, value, onChange, multiple, selfie, error, max = 3 }) {
  const list = multiple ? value : value ? [value] : [];
  async function pick(camera) {
    const opts = { mediaTypes: ['images'], quality: 0.5, base64: true, allowsEditing: false };
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const r = camera ? await ImagePicker.launchCameraAsync({ ...opts, cameraType: selfie ? 'front' : 'back' }) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets?.[0]?.base64) return;
    const url = `data:image/jpeg;base64,${r.assets[0].base64}`;
    onChange(multiple ? [...list, url].slice(0, max) : url);
  }
  return (
    <Field label={label} hint={hint} error={error}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {list.map((u, i) => (
          <TouchableOpacity key={i} onPress={() => onChange(multiple ? list.filter((_, k) => k !== i) : '')} style={{ marginRight: 8, marginBottom: 8 }}>
            <Image source={{ uri: u }} style={{ width: 90, height: 90, borderRadius: 8 }} />
            <Text style={{ fontSize: 11, textAlign: 'center', color: '#b42318' }}>Remove</Text>
          </TouchableOpacity>
        ))}
      </View>
      {(multiple ? list.length < max : !list.length) ? (
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1, marginRight: 6 }}><Button title="Take photo" secondary onPress={() => pick(true)} /></View>
          <View style={{ flex: 1 }}><Button title="Choose photo" secondary onPress={() => pick(false)} /></View>
        </View>
      ) : null}
    </Field>
  );
}

export default function ProviderScreen({ meta }) {
  const [f, setF] = useState(empty);
  const [kyc, setKyc] = useState(emptyKyc);
  const [work, setWork] = useState(emptyWork);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [down, setDown] = useState(false);
  const [terms, setTerms] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const cat = meta.categories.find((c) => c.id === f.category);
  const toggle = (sv) => setF((p) => ({ ...p, services: p.services.includes(sv) ? p.services.filter((x) => x !== sv) : [...p.services, sv] }));
  const unit = { seat: 'per seat', worker: 'per worker' }[cat?.unit] || 'per lead';

  async function submit() {
    setBusy(true); setErrors({});
    try {
      const res = await api.createProvider({ ...f, kyc, workPhotos: work });
      setDone(res.message); setF(empty); setKyc(emptyKyc); setWork(emptyWork);
    } catch (e) {
      setErrors(e.errors || { form: e.down ? '' : e.message || 'Network error' }); setDown(!!e.down);
    } finally { setBusy(false); }
  }

  if (done)
    return (
      <View>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Thank you!</Text>
        <Text style={{ marginBottom: 12 }}>{done}</Text>
        <Button title="Register another provider" onPress={() => setDone('')} />
      </View>
    );

  return (
    <View>
      <TermsModal visible={terms} onClose={() => setTerms(false)} />
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Join as a verified provider</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 8 }}>QCZ is a connector, not an employer. Upload your ID documents so we can verify you, then top up your wallet to receive confirmed leads. The client pays you directly and QCZ takes no cut of your job price.</Text>
      {errors.form ? <Text style={{ color: '#b42318', marginBottom: 8 }}>{errors.form}</Text> : null}
      {down ? <Outage /> : null}

      <Field label="Service category *" error={errors.category}>
        <Select value={cat ? cat.name : ''} onChange={(name) => setF((p) => ({ ...p, category: meta.categories.find((c) => c.name === name)?.id || '', services: [] }))} options={meta.categories.map((c) => c.name)} />
      </Field>
      {cat ? (
        <>
          <Field label="Sub-services you offer *" hint="Tick everything you offer" error={errors.services}>
            {cat.subServices.map((s, i) => <Check key={s.name} label={`${i + 1}. ${s.name}`} checked={f.services.includes(s.name)} onPress={() => toggle(s.name)} />)}
          </Field>
          <Text style={{ backgroundColor: '#fff8e8', padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13, overflow: 'hidden' }}>
            Providers pay {money(cat.leadPrice)} {unit} for each confirmed lead (minimum wallet {money(cat.walletMin)}). Wallet balances and bundles never expire. Dispatch pauses when your wallet reaches K0.
          </Text>
        </>
      ) : null}
      <Field label="Rates, availability or route (optional)"><Input multiline numberOfLines={3} maxLength={400} value={f.details} onChangeText={set('details')} placeholder="e.g. Leaving Mazabuka every Friday 06:00, 4 seats" /></Field>

      <Field label="Full name (as on your NRC) *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} /></Field>
      <Field label="Business / trading name (optional)"><Input value={f.businessName} onChangeText={set('businessName')} /></Field>
      <Field label="Primary WhatsApp number *" error={errors.phone}><Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} /></Field>
      <Field label="Alternative phone (optional)" error={errors.altPhone}><Input keyboardType="phone-pad" value={f.altPhone} onChangeText={set('altPhone')} /></Field>
      <Field label="Town / City you work in *" error={errors.city}><Select value={f.city} onChange={set('city')} options={meta.towns.map((t) => t.name)} placeholder="Choose your town (including launching-soon towns)…" /></Field>
      <Field label="Area / neighbourhood *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="e.g. Kaonga, Kabulonga" /></Field>
      <Field label="NRC number *" hint="Type it exactly as on your NRC card." error={errors.nrc}><Input value={f.nrc} onChangeText={set('nrc')} placeholder="000000/00/1" /></Field>
      <Field label="Years of experience (optional)"><Input keyboardType="number-pad" value={f.experienceYears} onChangeText={set('experienceYears')} /></Field>

      <Text style={{ fontSize: 18, fontWeight: '800', marginVertical: 8 }}>ID verification (KYC)</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 8 }}>Seen only by QCZ verification staff. Never shown to clients. <Text onPress={() => Linking.openURL(`${WEB_URL}/#privacy`)} style={{ color: '#0a4f66', fontWeight: '700' }}>Privacy Policy</Text></Text>
      <Photo label="NRC front *" value={kyc.nrcFront} onChange={(v) => setKyc({ ...kyc, nrcFront: v })} error={errors.nrcFront} />
      <Photo label="NRC back *" value={kyc.nrcBack} onChange={(v) => setKyc({ ...kyc, nrcBack: v })} error={errors.nrcBack} />
      <Photo label="Selfie holding your NRC *" hint="Hold the NRC next to your face so both are clear." selfie value={kyc.selfie} onChange={(v) => setKyc({ ...kyc, selfie: v })} error={errors.selfie} />
      <Field label="Registered Mobile Money network *" error={errors.momoNetwork}><Select value={f.momoNetwork} onChange={set('momoNetwork')} options={meta.momoNetworks} placeholder="MTN, Airtel or Zamtel" /></Field>
      <Field label="Registered Mobile Money number *" hint="The registered name must match your NRC name." error={errors.momoNumber}><Input keyboardType="phone-pad" value={f.momoNumber} onChangeText={set('momoNumber')} /></Field>
      <Photo label="Skill / licence / asset proof * (up to 3)" hint="Trade certificate, driver's licence with vehicle plate, or photos of your equipment or property." multiple value={kyc.proof} onChange={(v) => setKyc({ ...kyc, proof: v })} error={errors.proof} />
      <Field label="Local guarantor name *" error={errors.guarantorName}><Input value={f.guarantorName} onChangeText={set('guarantorName')} /></Field>
      <Field label="Guarantor phone *" error={errors.guarantorPhone}><Input keyboardType="phone-pad" value={f.guarantorPhone} onChangeText={set('guarantorPhone')} /></Field>

      <Text style={{ fontSize: 18, fontWeight: '800', marginVertical: 8 }}>Show your work (optional)</Text>
      <Photo label="Photos of jobs you have done (up to 4)" hint="Our team checks them, then they appear on your public profile. Never include people's faces or house numbers." multiple max={4} value={work} onChange={setWork} error={errors.workPhotos} />

      <Check label="I accept the 3-Strike Accountability Policy: 1st strike warning, 2nd strike 7-day suspension, 3rd strike permanent delisting and forfeiture of remaining wallet credit." checked={f.acceptedStrikePolicy} onPress={() => set('acceptedStrikePolicy')(!f.acceptedStrikePolicy)} />
      {errors.acceptedStrikePolicy ? <Text style={{ color: '#b42318' }}>{errors.acceptedStrikePolicy}</Text> : null}
      <Check label="I agree to the QCZ Terms & Conditions. QCZ is a connector, not an employer." checked={f.agreedToTerms} onPress={() => set('agreedToTerms')(!f.agreedToTerms)} />
      <Text onPress={() => setTerms(true)} style={{ color: '#0a4f66', fontWeight: '700', marginBottom: 8 }}>Read the Terms & Conditions</Text>
      {errors.agreedToTerms ? <Text style={{ color: '#b42318' }}>{errors.agreedToTerms}</Text> : null}
      <Button title={busy ? 'Uploading…' : 'Submit application'} onPress={submit} disabled={busy || !f.agreedToTerms || !f.acceptedStrikePolicy} />
      <Button title="Already verified? Top up your wallet" secondary onPress={() => Linking.openURL(`${WEB_URL}/#wallet`)} />
    </View>
  );
}
