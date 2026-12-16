import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking, BackHandler, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, money, WEB_URL } from './api';
import { Card, Chip, Banner, Page, TopBar, TermsModal, colors, radius } from './ui';

const Row = ({ icon, title, sub, onPress, last }) => (
  <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}><Ionicons name={icon} size={20} color={colors.brand} /></View>
    <View style={{ flex: 1 }}><Text style={{ fontWeight: '700', fontSize: 15 }}>{title}</Text>{sub ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>{sub}</Text> : null}</View>
    <Ionicons name="chevron-forward" size={18} color="#9fb0b8" />
  </Pressable>
);

export default function MoreScreen({ meta, onJoin, onFaq }) {
  const [terms, setTerms] = useState(false);
  const phones = meta?.contact?.phones || [{ label: 'Dispatch desk', number: '0976 392 848', call: true, whatsapp: true }];
  const email = meta?.contact?.email;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="More" />
      <TermsModal visible={terms} onClose={() => setTerms(false)} />
      <Page>
        <Card style={{ paddingVertical: 4 }}>
          <Row icon="briefcase" title="Become a provider" sub="Join and receive confirmed leads" onPress={onJoin} />
          <Row icon="help-circle" title="FAQs & help" sub="Answers about requests, payments and hours" onPress={onFaq} last />
        </Card>
        <Card style={{ paddingVertical: 4 }}>
          {phones.flatMap((p, i) => [
            p.call !== false ? <Row key={`c${i}`} icon="call" title={`Call ${p.label || 'us'}`} sub={p.number} onPress={() => Linking.openURL(`tel:${p.number.replace(/\s/g, '')}`)} /> : null,
            p.whatsapp !== false ? <Row key={`w${i}`} icon="logo-whatsapp" title={`WhatsApp ${p.label || 'us'}`} sub={p.number} onPress={() => Linking.openURL(`https://wa.me/${p.number.replace(/\D/g, '').replace(/^0/, '260')}`)} /> : null,
          ])}
          {email ? <Row icon="mail" title="Email us" sub={email} onPress={() => Linking.openURL(`mailto:${email}`)} last /> : null}
        </Card>
        <Card style={{ paddingVertical: 4 }}>
          <Row icon="document-text" title="Terms & Conditions" onPress={() => setTerms(true)} />
          <Row icon="shield-checkmark" title="Privacy policy" onPress={() => Linking.openURL(`${WEB_URL}/#privacy`)} last />
        </Card>
        <Card>
          <Text style={{ fontWeight: '800', marginBottom: 4 }}>Working hours</Text>
          <Text style={{ color: colors.muted, lineHeight: 20 }}>Sun–Thu 08:00–17:00 · Fri 08:00–14:00. Weekly rest: Fri 14:00 to Sat 18:00 (requests queue and are handled from Sat 18:00).</Text>
        </Card>
        <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 }}>Quick Connect Zambia is a connector, not an employer. We do not employ, supervise or guarantee providers.{'\n'}Version 1.1.0</Text>
      </Page>
    </View>
  );
}

const TABS = [{ id: 'clients', label: 'Clients' }, { id: 'providers', label: 'Providers' }, { id: 'hours', label: 'Hours & Corporate' }];

function coverage(meta) {
  const cats = meta.categories;
  const towns = meta.towns.filter((t) => t.status === 'active').map((t) => t.name);
  const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || 'selected towns');
  return [
    `We cover ${cats.length} main categories (${cats.reduce((n, c) => n + c.services.length, 0)} sub-services):`,
    ...cats.map((c, i) => `${String(i + 1).padStart(2, '0')}. ${c.name}: ${c.services.join(', ')}`),
    `Active in ${list(towns)}${meta.towns.some((t) => t.status === 'coming_soon') ? ', with more towns launching soon!' : '.'}`,
  ];
}

export function FaqScreen({ meta, onClose }) {
  const [tab, setTab] = useState('clients');
  const [open, setOpen] = useState(null);
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api.faq().then(setItems).catch(() => setFailed(true)); }, []);
  useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; }); return () => h.remove(); }, []);
  const fee = money(meta.billing.bookingFee);
  const fill = (t) => String(t).replaceAll('{{fee}}', fee);
  const body = (a) => (a.trim() === '{{coverage}}' ? coverage(meta) : fill(a).split('\n'));
  const cur = (items || []).filter((i) => i.tab === tab);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="FAQs & help" onBack={onClose} />
      <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 8 }}>
        {TABS.map((t) => <Chip key={t.id} label={t.label} active={tab === t.id} onPress={() => { setTab(t.id); setOpen(null); }} />)}
      </View>
      <Page>
        {failed ? <Banner tone="bad">Could not load the answers right now. Please call or WhatsApp 0976 392 848.</Banner> : null}
        {!items && !failed ? <ActivityIndicator color={colors.brand} /> : null}
        {cur.map((it, i) => (
          <Card key={it.id} style={{ padding: 0, overflow: 'hidden' }}>
            <Pressable onPress={() => setOpen(open === i ? null : i)} style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
              <Text style={{ flex: 1, fontWeight: '700', fontSize: 15, lineHeight: 21 }}>{fill(it.q)}</Text>
              <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={20} color={colors.brand} />
            </Pressable>
            {open === i ? <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>{body(it.a).map((l, k) => <Text key={k} style={{ color: '#2a3a42', lineHeight: 21, marginBottom: 4, paddingLeft: l.startsWith('• ') ? 6 : 0 }}>{l}</Text>)}</View> : null}
          </Card>
        ))}
        <Banner icon="chatbubbles">Still need help? Call or WhatsApp our Dispatch Desk on 0976 392 848.</Banner>
      </Page>
    </View>
  );
}
