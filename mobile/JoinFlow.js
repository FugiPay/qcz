import React, { useEffect, useState } from 'react';
import { Text, View, Image, Pressable, Alert, ScrollView, Linking, BackHandler } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { api, money, WEB_URL } from './api';
import { Field, Input, Select, Button, Check, Card, Banner, TopBar, StepBar, FlowFrame, TermsModal, Outage, colors, radius, tiles } from './ui';

const STEPS = ['Service', 'About you', 'ID check', 'Payout', 'Finish'];
const empty = { category: '', services: [], details: '', fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', city: '', area: '', experienceYears: '', momoNumber: '', momoNetwork: '', guarantorName: '', guarantorPhone: '', agreedToTerms: false, acceptedStrikePolicy: false };
const emptyKyc = { nrcFront: '', nrcBack: '', selfie: '', proof: [] };
const stepOf = (k) => (/^(category|services|details)/.test(k) ? 0 : /^(fullName|businessName|phone|altPhone|city|area|nrc|experienceYears)/.test(k) ? 1 : /^(nrcFront|nrcBack|selfie|proof|workPhotos|kyc)/.test(k) ? 2 : /^(momo|guarantor)/.test(k) ? 3 : 4);

// Photo tile: tap to take a photo or choose one; base64 data URL goes to the server
function Photo({ label, hint, value, onChange, multiple, selfie, error, max = 3 }) {
  const list = multiple ? value : value ? [value] : [];
  async function pick(camera) {
    const opts = { mediaTypes: ['images'], quality: 0.5, base64: true, allowsEditing: false };
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', camera ? 'Allow camera access in Settings to take a photo.' : 'Allow photo access in Settings to choose a photo.'); return; }
    const r = camera ? await ImagePicker.launchCameraAsync({ ...opts, cameraType: selfie ? 'front' : 'back' }) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets?.[0]?.base64) return;
    const url = `data:image/jpeg;base64,${r.assets[0].base64}`;
    onChange(multiple ? [...list, url].slice(0, max) : url);
  }
  const add = () => Alert.alert(label.replace(' *', ''), 'Add a photo', [{ text: 'Take photo', onPress: () => pick(true) }, { text: 'Choose from library', onPress: () => pick(false) }, { text: 'Cancel', style: 'cancel' }]);
  const full = multiple ? list.length >= max : list.length >= 1;
  return (
    <Field label={label} hint={hint} error={error}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {list.map((u, i) => (
          <View key={i} style={{ marginRight: 10, marginBottom: 10 }}>
            <Image source={{ uri: u }} style={{ width: 96, height: 96, borderRadius: radius.md }} />
            <Pressable hitSlop={8} onPress={() => onChange(multiple ? list.filter((_, k) => k !== i) : '')} style={{ position: 'absolute', top: -8, right: -8, backgroundColor: '#fff', borderRadius: 12 }}><Ionicons name="close-circle" size={24} color={colors.bad} /></Pressable>
          </View>
        ))}
        {!full ? (
          <Pressable onPress={add} style={({ pressed }) => ({ width: 96, height: 96, borderRadius: radius.md, borderWidth: 2, borderStyle: 'dashed', borderColor: error ? colors.bad : '#b5c4cb', alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.tint : '#fff' })}>
            <Ionicons name="camera" size={26} color={colors.brand} /><Text style={{ color: colors.brand, fontWeight: '700', fontSize: 12, marginTop: 4 }}>Add photo</Text>
          </Pressable>
        ) : null}
      </View>
    </Field>
  );
}

export default function JoinFlow({ meta, onClose, onWallet }) {
  const [step, setStep] = useState(0);
  const [f, setF] = useState(empty);
  const [kyc, setKyc] = useState(emptyKyc);
  const [work, setWork] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [down, setDown] = useState(false);
  const [terms, setTerms] = useState(false);
  const set = (k) => (v) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const cat = meta.categories.find((c) => c.id === f.category);
  const toggle = (sv) => { setF((p) => ({ ...p, services: p.services.includes(sv) ? p.services.filter((x) => x !== sv) : [...p.services, sv] })); setErrors((e) => ({ ...e, services: undefined })); };
  const unit = { seat: 'per seat', worker: 'per worker' }[cat?.unit] || 'per lead';
  const dirty = !!(f.category || f.fullName || f.phone || kyc.nrcFront);

  function leave() {
    if (done || !dirty) return onClose();
    Alert.alert('Leave this application?', 'What you entered will be lost.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: onClose }]);
  }
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (!done && step > 0) setStep(step - 1); else leave(); return true; });
    return () => h.remove();
  }, [step, done, dirty]);

  function check(s) {
    const e = {};
    if (s === 0) { if (!f.category) e.category = 'Choose a category.'; else if (!f.services.length) e.services = 'Tick at least one service.'; }
    if (s === 1) {
      if (!f.fullName.trim()) e.fullName = 'Type your name as on your NRC.'; if (f.phone.replace(/\D/g, '').length < 9) e.phone = 'Type a valid WhatsApp number.';
      if (!f.city) e.city = 'Choose your town.'; if (!f.area.trim()) e.area = 'Add your area.'; if (!f.nrc.trim()) e.nrc = 'Type your NRC number.';
    }
    if (s === 2) {
      if (!kyc.nrcFront) e.nrcFront = 'Add a photo of the NRC front.'; if (!kyc.nrcBack) e.nrcBack = 'Add a photo of the NRC back.';
      if (!kyc.selfie) e.selfie = 'Add a selfie holding your NRC.'; if (!kyc.proof.length) e.proof = 'Add at least one proof photo.';
    }
    if (s === 3) {
      if (!f.momoNetwork) e.momoNetwork = 'Choose your network.'; if (!f.momoNumber.trim()) e.momoNumber = 'Type your mobile money number.';
      if (!f.guarantorName.trim()) e.guarantorName = 'Type the guarantor name.'; if (!f.guarantorPhone.trim()) e.guarantorPhone = 'Type the guarantor phone.';
    }
    setErrors(e); return !Object.keys(e).length;
  }
  const next = () => { if (check(step)) setStep(step + 1); };

  async function submit() {
    setBusy(true); setErrors({}); setDown(false);
    try {
      const res = await api.createProvider({ ...f, kyc, workPhotos: work });
      setDone(res.message);
    } catch (e) {
      const errs = e.errors || { form: e.down ? '' : e.message || 'Network error' };
      setErrors(errs); setDown(!!e.down);
      const keys = Object.keys(errs).filter((k) => k !== 'form');
      if (keys.length) setStep(Math.min(...keys.map(stepOf)));
    } finally { setBusy(false); }
  }

  if (done)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 }}>
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: colors.okBg, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}><Ionicons name="checkmark-circle" size={64} color={colors.ok} /></View>
          <Text style={{ fontSize: 26, fontWeight: '800', marginBottom: 8 }}>Application received</Text>
          <Text style={{ textAlign: 'center', color: colors.muted, lineHeight: 22, marginBottom: 24 }}>{done}</Text>
        </View>
        <Button title="Done" onPress={onClose} />
        <Button title="Open wallet" variant="ghost" onPress={onWallet} />
      </View>
    );

  const errList = Object.entries(errors).filter(([, v]) => v);
  return (
    <FlowFrame
      top={<><TopBar title="Join as a provider" onBack={step > 0 ? () => setStep(step - 1) : leave} /><StepBar steps={STEPS} current={step} /></>}
      footer={step < 4 ? <Button title="Continue" onPress={next} /> : <Button title="Submit application" onPress={submit} loading={busy} disabled={!f.agreedToTerms || !f.acceptedStrikePolicy} />}
    >
      <TermsModal visible={terms} onClose={() => setTerms(false)} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}
        {down ? <Outage /> : null}
        {step === 4 && errList.length ? <Banner tone="bad">Please go back and fix: {errList.map(([, v]) => v).join(' ')}</Banner> : null}

        {step === 0 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>What do you offer?</Text>
            <Text style={{ color: colors.muted, marginBottom: 14 }}>QCZ is a connector, not an employer. The client pays you directly and QCZ takes no cut of your job price.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {meta.categories.map((c, i) => {
                const t = tiles[i % tiles.length]; const on = f.category === c.id;
                return (
                  <Pressable key={c.id} onPress={() => { setF((p) => ({ ...p, category: c.id, services: [] })); setErrors({}); }} style={{ width: '48.5%', borderRadius: radius.lg, padding: 12, marginBottom: 10, backgroundColor: on ? t.bg : '#fff', borderWidth: 2, borderColor: on ? t.fg : colors.line }}>
                    <Text style={{ fontSize: 26 }}>{c.icon}</Text>
                    <Text numberOfLines={2} style={{ fontWeight: '800', fontSize: 13, marginTop: 6, color: on ? t.fg : colors.text }}>{c.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.category ? <Text style={{ color: colors.bad, marginBottom: 8 }}>{errors.category}</Text> : null}
            {cat ? (
              <View>
                <Text style={{ fontWeight: '800', fontSize: 16, marginTop: 6 }}>Tick everything you offer</Text>
                {cat.subServices.map((s) => <Check key={s.name} label={s.name} checked={f.services.includes(s.name)} onPress={() => toggle(s.name)} />)}
                {errors.services ? <Text style={{ color: colors.bad }}>{errors.services}</Text> : null}
                <View style={{ height: 8 }} />
                <Banner tone="warn" icon="wallet">Providers pay {money(cat.leadPrice)} {unit} for each confirmed lead (minimum wallet {money(cat.walletMin)}). Wallet balances and bundles never expire. Dispatch pauses when your wallet reaches K0.</Banner>
                <Field label="Rates, availability or route (optional)"><Input multiline maxLength={400} value={f.details} onChangeText={set('details')} placeholder="e.g. Leaving Mazabuka every Friday 06:00, 4 seats" /></Field>
              </View>
            ) : null}
          </View>
        ) : null}

        {step === 1 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 14 }}>About you</Text>
            <Field label="Full name (as on your NRC) *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} autoCapitalize="words" /></Field>
            <Field label="Business / trading name (optional)"><Input value={f.businessName} onChangeText={set('businessName')} /></Field>
            <Field label="Primary WhatsApp number *" error={errors.phone}><Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} placeholder="0976 000 000" /></Field>
            <Field label="Alternative phone (optional)" error={errors.altPhone}><Input keyboardType="phone-pad" value={f.altPhone} onChangeText={set('altPhone')} /></Field>
            <Field label="Town / City you work in *" error={errors.city}><Select icon="location" value={f.city} onChange={set('city')} options={meta.towns.map((t) => t.name)} placeholder="Choose your town…" title="Choose your town" /></Field>
            <Field label="Area / neighbourhood *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="e.g. Kaonga, Kabulonga" /></Field>
            <Field label="NRC number *" hint="Type it exactly as on your NRC card." error={errors.nrc}><Input value={f.nrc} onChangeText={set('nrc')} placeholder="000000/00/1" keyboardType="numbers-and-punctuation" /></Field>
            <Field label="Years of experience (optional)"><Input keyboardType="number-pad" value={f.experienceYears} onChangeText={set('experienceYears')} /></Field>
          </View>
        ) : null}

        {step === 2 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Verify your ID</Text>
            <Banner icon="lock-closed">Seen only by QCZ verification staff. Never shown to clients. <Text onPress={() => Linking.openURL(`${WEB_URL}/#privacy`)} style={{ color: colors.brand, fontWeight: '700' }}>Privacy Policy</Text></Banner>
            <Photo label="NRC front *" value={kyc.nrcFront} onChange={(v) => { setKyc({ ...kyc, nrcFront: v }); setErrors((e) => ({ ...e, nrcFront: undefined })); }} error={errors.nrcFront} />
            <Photo label="NRC back *" value={kyc.nrcBack} onChange={(v) => { setKyc({ ...kyc, nrcBack: v }); setErrors((e) => ({ ...e, nrcBack: undefined })); }} error={errors.nrcBack} />
            <Photo label="Selfie holding your NRC *" hint="Hold the NRC next to your face so both are clear." selfie value={kyc.selfie} onChange={(v) => { setKyc({ ...kyc, selfie: v }); setErrors((e) => ({ ...e, selfie: undefined })); }} error={errors.selfie} />
            <Photo label="Skill / licence / asset proof * (up to 3)" hint="Trade certificate, driver's licence with vehicle plate, or photos of your equipment or property." multiple value={kyc.proof} onChange={(v) => { setKyc({ ...kyc, proof: v }); setErrors((e) => ({ ...e, proof: undefined })); }} error={errors.proof} />
            <Photo label="Photos of jobs you have done (optional, up to 4)" hint="Our team checks them, then they appear on your public profile. Never include people's faces or house numbers." multiple max={4} value={work} onChange={setWork} error={errors.workPhotos} />
          </View>
        ) : null}

        {step === 3 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 14 }}>Payout and guarantor</Text>
            <Field label="Registered Mobile Money network *" error={errors.momoNetwork}><Select value={f.momoNetwork} onChange={set('momoNetwork')} options={meta.momoNetworks} placeholder="MTN, Airtel or Zamtel" title="Mobile Money network" /></Field>
            <Field label="Registered Mobile Money number *" hint="The registered name must match your NRC name." error={errors.momoNumber}><Input keyboardType="phone-pad" value={f.momoNumber} onChangeText={set('momoNumber')} /></Field>
            <Field label="Local guarantor name *" error={errors.guarantorName}><Input value={f.guarantorName} onChangeText={set('guarantorName')} autoCapitalize="words" /></Field>
            <Field label="Guarantor phone *" error={errors.guarantorPhone}><Input keyboardType="phone-pad" value={f.guarantorPhone} onChangeText={set('guarantorPhone')} /></Field>
          </View>
        ) : null}

        {step === 4 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 12 }}>Review and agree</Text>
            <Card>
              <Text style={{ fontWeight: '800', fontSize: 16 }}>{f.fullName}{f.businessName ? ` · ${f.businessName}` : ''}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{cat?.name}: {f.services.join(', ')}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{[f.area, f.city].filter(Boolean).join(', ')} · {f.phone}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{f.momoNetwork} {f.momoNumber}</Text>
              <Text style={{ color: colors.ok, marginTop: 6, fontWeight: '700' }}>{3 + kyc.proof.length + work.length} photos attached</Text>
            </Card>
            <Check label="I accept the 3-Strike Accountability Policy: 1st strike warning, 2nd strike 7-day suspension, 3rd strike permanent delisting and forfeiture of remaining wallet credit." checked={f.acceptedStrikePolicy} onPress={() => set('acceptedStrikePolicy')(!f.acceptedStrikePolicy)} />
            {errors.acceptedStrikePolicy ? <Text style={{ color: colors.bad }}>{errors.acceptedStrikePolicy}</Text> : null}
            <Check label="I agree to the QCZ Terms & Conditions. QCZ is a connector, not an employer." checked={f.agreedToTerms} onPress={() => set('agreedToTerms')(!f.agreedToTerms)} />
            <Text onPress={() => setTerms(true)} style={{ color: colors.brand, fontWeight: '700', marginLeft: 36, marginBottom: 8 }}>Read the Terms & Conditions</Text>
            {errors.agreedToTerms ? <Text style={{ color: colors.bad }}>{errors.agreedToTerms}</Text> : null}
          </View>
        ) : null}
      </ScrollView>
    </FlowFrame>
  );
}
