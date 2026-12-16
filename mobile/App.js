import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, BackHandler, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from './api';
import { colors, shadow, Outage, Page, TopBar, Logo } from './ui';
import HomeScreen from './HomeScreen';
import BrowseScreen from './BrowseScreen';
import RequestFlow from './RequestFlow';
import JoinFlow from './JoinFlow';
import WalletScreen from './WalletScreen';
import MoreScreen, { FaqScreen } from './MoreScreen';

const TABS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'browse', label: 'Browse', icon: 'search' },
  { id: 'request', label: 'Request', fab: true },
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'more', label: 'More', icon: 'menu' },
];

function TabBar({ tab, onTab }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8) }]}>
      {TABS.map((t) => {
        const on = tab === t.id;
        if (t.fab)
          return (
            <Pressable key={t.id} onPress={() => onTab('request')} accessibilityLabel="Request a provider" style={{ flex: 1, alignItems: 'center' }}>
              <View style={[{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: -22, borderWidth: 4, borderColor: '#fff' }, shadow]}><Ionicons name="add" size={32} color="#3b2600" /></View>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.brand, marginTop: 2 }}>{t.label}</Text>
            </Pressable>
          );
        return (
          <Pressable key={t.id} onPress={() => onTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
            <Ionicons name={on ? t.icon : `${t.icon}-outline`} size={24} color={on ? colors.brand : '#8a99a1'} />
            <Text style={{ fontSize: 11, fontWeight: on ? '800' : '600', color: on ? colors.brand : '#8a99a1', marginTop: 2 }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Shell() {
  const [tab, setTab] = useState('home');
  const [flow, setFlow] = useState(''); // '', 'request', 'join', 'faq'
  const [category, setCategory] = useState('');
  const [prefill, setPrefill] = useState({ service: '', provider: null, category: '' });
  const [town, setTown] = useState('');
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => {
    setErr(false);
    return api.meta()
      .then((m) => (Array.isArray(m.categories) && Number.isFinite(Number(m.billing?.bookingFee)) ? setMeta(m) : Promise.reject(new Error('bad meta'))))
      .catch(() => setErr(true));
  }, []);
  useEffect(() => { load(); }, []);

  // Android back: close to Home first (flows handle their own back button)
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (!flow && tab !== 'home') { setTab('home'); return true; } return false; });
    return () => h.remove();
  }, [flow, tab]);

  const openRequest = (service = '', provider = null, category = '') => { setPrefill({ service, provider, category }); setFlow('request'); };
  const onTab = (id) => { if (id === 'request') openRequest(); else { setTab(id); if (id === 'browse') setCategory(''); } };
  const openCategory = (id) => openRequest('', null, id); // Home cards go straight to the request form
  const browseAll = () => { setCategory(''); setTab('browse'); };

  if (err && !meta)
    return <View style={{ flex: 1, backgroundColor: colors.bg }}><TopBar title="Quick Connect Zambia" /><Page><Outage onRetry={load} /></Page></View>;
  if (!meta)
    return <View style={{ flex: 1, backgroundColor: colors.brandDark, alignItems: 'center', justifyContent: 'center' }}><StatusBar style="light" /><Logo size={130} /><Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 18 }}>Quick Connect <Text style={{ color: colors.accent }}>Zambia</Text></Text><Text style={{ color: '#b8d3dd', marginTop: 4 }}>Find people you can trust</Text><ActivityIndicator color="#fff" style={{ marginTop: 24 }} /></View>;

  const light = !flow && tab === 'home' && !meta.banner;
  if (flow === 'request') return <RequestFlow key={`${prefill.service}-${prefill.category}-${prefill.provider?.id || ''}`} meta={meta} prefillService={prefill.service} prefillProvider={prefill.provider} prefillCategory={prefill.category} prefillCity={town} onClose={() => setFlow('')} />;
  if (flow === 'join') return <JoinFlow meta={meta} onClose={() => setFlow('')} onWallet={() => { setFlow(''); setTab('wallet'); }} />;
  if (flow === 'faq') return <FaqScreen meta={meta} onClose={() => setFlow('')} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={light ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        {tab === 'home' ? <HomeScreen meta={meta} town={town} onTown={setTown} onCategory={openCategory} onRequest={openRequest} onBrowse={browseAll} onJoin={() => setFlow('join')} refreshing={refreshing} onRefresh={() => { setRefreshing(true); load().finally(() => setRefreshing(false)); }} />
          : tab === 'browse' ? <BrowseScreen key={`${category}-${town}`} meta={meta} initialCategory={category} initialCity={town} onRequest={openRequest} />
          : tab === 'wallet' ? <WalletScreen meta={meta} onJoin={() => setFlow('join')} />
          : <MoreScreen meta={meta} onJoin={() => setFlow('join')} onFaq={() => setFlow('faq')} />}
      </View>
      <TabBar tab={tab} onTab={onTab} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}
