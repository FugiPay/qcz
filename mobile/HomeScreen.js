import React from 'react';
import { View, Text, Pressable, ScrollView, Linking, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, Card, Button, Logo, Select } from './ui';

const Perk = ({ icon, text }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, marginRight: 8, marginBottom: 8 }}>
    <Ionicons name={icon} size={14} color="#fff" style={{ marginRight: 5 }} />
    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>{text}</Text>
  </View>
);

const Step = ({ n, title, text }) => (
  <View style={{ flexDirection: 'row', marginBottom: 14 }}>
    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}><Text style={{ fontWeight: '800', color: '#3b2600' }}>{n}</Text></View>
    <View style={{ flex: 1 }}><Text style={{ fontWeight: '800', fontSize: 15 }}>{title}</Text><Text style={{ color: colors.muted, marginTop: 2, lineHeight: 19 }}>{text}</Text></View>
  </View>
);

// Six shortcut cards, matched to the service lines by name
const SHORTCUTS = [
  { re: /artisan|technician/i, name: 'Artisan', sub: 'Plumber, electrician, carpenter etc', icon: '🛠️' },
  { re: /domestic|home/i, name: 'Home Helps', sub: 'Maid, gardener, care giver etc', icon: '🏠' },
  { re: /property|rent|real estate/i, name: 'Rental & Property', sub: 'Houses, flats & plots for sale', icon: '🏢' },
  { re: /transport|ride/i, name: 'Transport', sub: 'Local and intercity transit', icon: '🚌' },
  { re: /errand|delivery|day work/i, name: 'Errands Runner / Day Work', sub: 'Grocery, spare parts runs / piece work', icon: '🏃' },
  { re: /hire|event|equipment/i, name: 'Hire & Events Equipment', sub: 'Catering dishes / portable toilets', icon: '🎪' },
];

export default function HomeScreen({ meta, town, onTown, onCategory, onRequest, onBrowse, onJoin, refreshing, onRefresh }) {
  const insets = useSafeAreaInsets();
  const fee = Number(meta.billing.bookingFee);
  const phone = (meta.contact?.phones || []).find((p) => p.call !== false) || { number: '0976 392 848' };
  const wa = (meta.contact?.phones || []).find((p) => p.whatsapp !== false);
  const cards = SHORTCUTS.map((sc) => ({ ...sc, line: meta.categories.find((c) => sc.re.test(c.name)) })).filter((c) => c.line);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor="#fff" />}>
      {meta.banner ? <View style={{ backgroundColor: colors.accent, paddingTop: insets.top + 6, paddingBottom: 8, paddingHorizontal: 16 }}><Text style={{ textAlign: 'center', fontWeight: '700', color: '#3b2600', fontSize: 13 }}>{meta.banner.text}</Text></View> : null}
      <View style={{ backgroundColor: colors.brandDark, paddingTop: meta.banner ? 16 : insets.top + 18, paddingHorizontal: 20, paddingBottom: 28, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', right: -50, top: -30, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(245,158,11,0.18)' }} />
        <View style={{ position: 'absolute', left: -60, bottom: -70, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.06)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Logo size={44} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>Quick Connect <Text style={{ color: colors.accent }}>Zambia</Text></Text>
            <Text style={{ color: '#b8d3dd', fontSize: 12 }}>Your link to verified service providers</Text>
          </View>
          <Pressable onPress={() => Linking.openURL(`tel:${phone.number.replace(/\s/g, '')}`)} accessibilityLabel="Call dispatch desk" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="call" size={19} color="#fff" /></Pressable>
        </View>

        <View style={{ backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, marginTop: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Ionicons name="location" size={18} color="#d92d20" /><Text style={{ fontWeight: '800', marginLeft: 6 }}>Select Town</Text>
          </View>
          <Select value={town} onChange={onTown} options={meta.towns.map((t) => t.name)} placeholder="All towns" title="Select your town" clearable />
        </View>

        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 20, lineHeight: 34 }}>Find verified service providers you can trust.</Text>
        <Text style={{ color: '#d3e4ea', marginTop: 8, lineHeight: 21 }}>Do you need a vetted service provider? Get connected today.</Text>

        <View style={{ flexDirection: 'row', marginTop: 16 }}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Button title="Request a Provider" variant="accent" onPress={() => onRequest()} />
            <Text style={{ color: '#b8d3dd', fontSize: 12, textAlign: 'center' }}>Tell us what you need</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Pressable onPress={onBrowse} style={({ pressed }) => ({ borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: radius.md, paddingVertical: 13, alignItems: 'center', marginVertical: 5, opacity: pressed ? 0.8 : 1 })}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Browse Providers</Text></Pressable>
            <Text style={{ color: '#b8d3dd', fontSize: 12, textAlign: 'center' }}>Explore all verified pros</Text>
          </View>
        </View>
      </View>

      <View style={{ padding: 16 }}>
        <Text style={{ fontSize: 20, fontWeight: '800', marginTop: 4 }}>Our Services</Text>
        <Text style={{ color: colors.muted, marginBottom: 10 }}>Tap a category to request directly</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {cards.map((c) => (
            <Pressable key={c.line.id} onPress={() => onCategory(c.line.id)} style={({ pressed }) => ({ width: '48.5%', backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: colors.line, opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Text style={{ fontSize: 22 }}>{c.icon}</Text></View>
              <Text numberOfLines={2} style={{ fontWeight: '800', fontSize: 14, color: colors.brandDark, minHeight: 36 }}>{c.name}</Text>
              <Text numberOfLines={3} style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{c.sub}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ backgroundColor: colors.brandDark, borderRadius: radius.lg, padding: 14, marginBottom: 16 }}>
          <Text style={{ color: '#fff', fontWeight: '800', lineHeight: 21 }}>{fee > 0 ? `Client Booking Fee: K${fee} via Mobile Money (MTN, Airtel, Zamtel) • Before final submission` : 'No booking fee today'}</Text>
          <Text style={{ color: '#b8d3dd', marginTop: 6, fontSize: 13 }}>🔒 Secure Mobile Money Checkout</Text>
        </View>

        <Text style={{ fontSize: 20, fontWeight: '800', marginBottom: 12 }}>How it works</Text>
        <Card>
          <Step n="1" title="Tell us what you need" text="Pick a service, add a few details and your location." />
          <Step n="2" title={fee > 0 ? `Pay the K${fee} booking fee` : 'Submit your request'} text={fee > 0 ? 'Online by mobile money or card, or by phone menu (USSD) on a button phone.' : 'No booking fee right now.'} />
          <View style={{ flexDirection: 'row' }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}><Text style={{ fontWeight: '800', color: '#3b2600' }}>3</Text></View>
            <View style={{ flex: 1 }}><Text style={{ fontWeight: '800', fontSize: 15 }}>Get connected</Text><Text style={{ color: colors.muted, marginTop: 2, lineHeight: 19 }}>Our dispatch desk calls you and connects you with a verified provider. You pay the provider directly.</Text></View>
          </View>
        </Card>

        <Card style={{ backgroundColor: colors.tint, borderColor: colors.tint }} onPress={onJoin}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', fontSize: 16, color: colors.brandDark }}>Offer a service?</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>Join as a verified provider and receive confirmed leads.</Text>
            </View>
            <Ionicons name="arrow-forward-circle" size={32} color={colors.brand} />
          </View>
        </Card>

        <Card>
          <Text style={{ fontWeight: '800', fontSize: 16, marginBottom: 6 }}>Need help now?</Text>
          <Text style={{ color: colors.muted, marginBottom: 6 }}>{phone.label || 'Dispatch desk'}: {phone.number}</Text>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1, marginRight: 6 }}><Button title="Call" secondary icon="call" onPress={() => Linking.openURL(`tel:${phone.number.replace(/\s/g, '')}`)} /></View>
            {wa ? <View style={{ flex: 1, marginLeft: 6 }}><Button title="WhatsApp" secondary icon="logo-whatsapp" onPress={() => Linking.openURL(`https://wa.me/${wa.number.replace(/\D/g, '').replace(/^0/, '260')}`)} /></View> : null}
          </View>
        </Card>
        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 4 }}>Sun–Thu 08:00–17:00 · Fri 08:00–14:00. Weekly rest: Fri 14:00 to Sat 18:00 (requests queue and are handled from Sat 18:00). QCZ is a connector, not an employer. We do not employ, supervise or guarantee providers.</Text>
      </View>
    </ScrollView>
  );
}
