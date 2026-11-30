import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, TouchableOpacity, Linking, ActivityIndicator, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api } from './api';
import { colors, Button } from './ui';
import BrowseScreen from './BrowseScreen';
import JoinScreen from './JoinScreen';

export default function App() {
  const [tab, setTab] = useState('home');
  const [category, setCategory] = useState('');
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState('');

  const load = () => { setErr(''); api.meta().then(setMeta).catch(() => setErr('Cannot reach the server. Check your connection.')); };
  useEffect(load, []);
  const openCategory = (id) => { setCategory(id); setTab('browse'); };

  const Tab = ({ id, label }) => (
    <TouchableOpacity onPress={() => (id === 'browse' ? openCategory('') : setTab(id))} style={{ flex: 1, padding: 12, borderBottomWidth: 3, borderBottomColor: tab === id ? colors.accent : 'transparent' }}>
      <Text style={{ textAlign: 'center', fontWeight: '700', color: colors.brand }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#073a4c', paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0 }}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: '#073a4c', paddingTop: 12 }}>
        <Text style={{ textAlign: 'center', fontSize: 20, fontWeight: '800', color: '#fff', paddingBottom: 10 }}>
          Quick Connect <Text style={{ color: colors.accent }}>Zambia</Text>
        </Text>
        <View style={{ backgroundColor: '#fff', flexDirection: 'row' }}>
          <Tab id="home" label="Home" />
          <Tab id="browse" label="Browse" />
          <Tab id="join" label="List yourself" />
        </View>
      </View>
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        {err ? (
          <View><Text style={{ color: '#b42318', marginBottom: 8 }}>{err}</Text><Button title="Retry" onPress={load} /></View>
        ) : !meta ? (
          <ActivityIndicator color={colors.brand} />
        ) : tab === 'home' ? (
          <View>
            <Text style={{ fontSize: 24, fontWeight: '800', marginBottom: 8 }}>Find people you can call</Text>
            <Text style={{ marginBottom: 16 }}>Artisans, maids and garden boys, errand runners, rides to Lusaka, and people who handle houses and apartments.</Text>
            {meta.categories.map((c) => (
              <TouchableOpacity key={c.id} onPress={() => openCategory(c.id)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#dde5ea' }}>
                <Text style={{ fontSize: 26, marginRight: 12 }}>{c.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', fontSize: 16 }}>{c.name}</Text>
                  <Text style={{ color: '#5b6b73', fontSize: 12 }}>{c.blurb}</Text>
                </View>
              </TouchableOpacity>
            ))}
            <Button title="List yourself" secondary onPress={() => setTab('join')} />
            <Button title="Call / WhatsApp 0976392848" secondary onPress={() => Linking.openURL('tel:0976392848')} />
            <Text style={{ color: '#5b6b73', marginTop: 8, fontSize: 12 }}>QCZ is a directory. We list people but do not employ, supervise or guarantee them. Agree prices and terms directly and take sensible precautions.</Text>
          </View>
        ) : tab === 'browse' ? (
          <BrowseScreen key={category} meta={meta} initialCategory={category} onJoin={() => setTab('join')} />
        ) : (
          <JoinScreen meta={meta} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
