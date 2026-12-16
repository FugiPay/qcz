import React, { useState } from 'react';
import { Text, View, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, money } from './api';
import { Field, Input, Button, Card, Banner, Page, TopBar, UssdSteps, Outage, colors, radius } from './ui';

const QUICK = [50, 100, 200, 500];

// Verified providers top up their prepaid wallet or buy a bundle. Balances never expire; dispatch pauses at K0.
export default function WalletScreen({ meta, onJoin }) {
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [info, setInfo] = useState(null);
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [down, setDown] = useState(false);
  const [manual, setManual] = useState(null);

  async function lookup() {
    if (!phone.trim()) { setErr('Type the phone number you registered with.'); return; }
    setBusy(true); setErr(''); setDown(false);
    try { const i = await api.walletLookup(phone.trim()); setInfo(i); setAmount(String(i.walletMin)); }
    catch (e) { setErr(e.down ? '' : e.message); setDown(!!e.down); setInfo(null); } finally { setBusy(false); }
  }
  async function pay(body) {
    setBusy(true); setErr('');
    try {
      const { link } = await api.walletPay({ phone: phone.trim(), email: email.trim() || undefined, ...body });
      await Linking.openURL(link);
    } catch (e) {
      setErr(e.code === 'PAYMENTS_OFF' || e.status === 503 ? 'Online payment is not available yet. Please call QCZ on 0976 392 848 to top up.' : e.message);
    } finally { setBusy(false); }
  }
  const unitWord = { seat: 'per seat', worker: 'per worker' }[info?.unit] || 'per lead';
  const amt = Number(amount);
  const tooLow = info && (!Number.isFinite(amt) || amt < info.walletMin);

  if (manual)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <TopBar title="Top up by phone menu" onBack={() => setManual(null)} />
        <Page>
          <UssdSteps meta={meta} title="Pay by phone menu (USSD)" amount={manual.amount} reference={manual.ref}
            extra={<Banner>Your wallet is credited once our team confirms the payment. Your QCZ ID is {info?.qczId}{info?.nrcRef ? ` and your NRC reference is ${info.nrcRef}` : ''}.</Banner>}
            onDone={() => setManual(null)} />
        </Page>
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Provider wallet" subtitle="Top up and buy bundles" />
      <Page>
        {!info ? (
          <View>
            <Card style={{ backgroundColor: colors.brandDark, borderColor: colors.brandDark }}>
              <Ionicons name="wallet" size={30} color={colors.accent} />
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 18, marginTop: 8 }}>Pay only for confirmed leads</Text>
              <Text style={{ color: '#b8d3dd', marginTop: 4, lineHeight: 20 }}>Prepaid balances and bundle leads never expire. Dispatch pauses automatically when your wallet reaches K0.</Text>
            </Card>
            {down ? <Outage onRetry={lookup} /> : null}
            <Field label="Phone number you registered with" error={err}>
              <Input keyboardType="phone-pad" value={phone} onChangeText={(v) => { setPhone(v); setErr(''); }} placeholder="097XXXXXXX" />
            </Field>
            <Button title="Continue" onPress={lookup} loading={busy} />
            <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 8 }}>For verified providers. Not verified yet? <Text onPress={onJoin} style={{ color: colors.brand, fontWeight: '800' }}>Join as a provider</Text></Text>
          </View>
        ) : (
          <View>
            <Card>
              <Text style={{ fontSize: 20, fontWeight: '800' }}>Hello {info.name} 👋</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{info.line}: {money(info.leadPrice)} {unitWord} for each confirmed lead.</Text>
              <Text onPress={() => { setInfo(null); setErr(''); }} style={{ color: colors.brand, fontWeight: '700', marginTop: 8 }}>Not you? Change number</Text>
            </Card>

            <Card>
              <Text style={{ fontWeight: '800', fontSize: 16, marginBottom: 10 }}>Top up your wallet</Text>
              <View style={{ flexDirection: 'row', marginBottom: 10 }}>
                {[info.walletMin, ...QUICK.filter((x) => x > info.walletMin)].slice(0, 4).map((x) => (
                  <Text key={x} onPress={() => setAmount(String(x))} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, marginRight: 8, overflow: 'hidden', fontWeight: '700', backgroundColor: Number(amount) === x ? colors.brand : colors.tint, color: Number(amount) === x ? '#fff' : colors.brand }}>{money(x)}</Text>
                ))}
              </View>
              <Input keyboardType="number-pad" value={amount} onChangeText={setAmount} />
              <Text style={{ color: colors.muted, fontSize: 12, marginVertical: 6 }}>Minimum top-up {money(info.walletMin)}.</Text>
              <Field label="Email for your receipt (optional)"><Input keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} /></Field>
              <Button title={`Pay online ${money(amt)}`} icon="lock-closed" onPress={() => pay({ type: 'topup', amount: amt })} loading={busy} disabled={tooLow} />
              {meta.ussd ? <Button title="Pay manually by USSD" secondary icon="keypad" onPress={() => setManual({ amount: amt, ref: info.qczId })} disabled={tooLow} /> : null}
            </Card>

            {info.plans?.length ? (
              <View>
                <Text style={{ fontWeight: '800', fontSize: 16, marginVertical: 6 }}>Or buy a bundle</Text>
                {info.plans.map((p) => (
                  <Card key={p.key}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}><Text style={{ fontWeight: '800', fontSize: 16 }}>{p.name}</Text>{p.leads ? <Text style={{ color: colors.muted }}>{p.leads} leads</Text> : null}</View>
                      <View style={{ width: 150 }}>
                        <Button title={`Pay online ${money(p.price)}`} small onPress={() => pay({ type: 'plan', planKey: p.key })} disabled={busy} />
                        {meta.ussd ? <Button title="Pay by USSD" small secondary onPress={() => setManual({ amount: p.price, ref: info.qczId })} /> : null}
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            ) : null}
            {err ? <Banner tone="bad">{err}</Banner> : null}
            <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>Online checkout takes you to Flutterwave to pay by mobile money (MTN, Airtel, Zamtel) or card{meta.gatewayFeePaidBy === 'client' ? '; a small processing fee is added at checkout and paid by you' : ''}. Your wallet is credited automatically. Manual USSD: our team confirms and credits your wallet.</Text>
          </View>
        )}
      </Page>
    </View>
  );
}
