import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, Linking, Modal, ScrollView, ActivityIndicator, FlatList, Platform, KeyboardAvoidingView, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from './api';
import { colors, radius, shadow, tiles } from './theme';

export { colors, radius, shadow, tiles };

export const Logo = ({ size = 36, style }) => <Image source={require('./assets/logo.png')} style={[{ width: size, height: size }, style]} resizeMode="contain" accessibilityLabel="Quick Connect Zambia" />;

// ---------- basic controls
export const Button = ({ title, onPress, disabled, secondary, variant, icon, loading, small, style }) => {
  const v = variant || (secondary ? 'secondary' : 'primary');
  const bg = { primary: colors.brand, accent: colors.accent, secondary: colors.tint, ghost: 'transparent', danger: colors.badBg }[v];
  const fg = { primary: '#fff', accent: '#3b2600', secondary: colors.brand, ghost: colors.brand, danger: colors.bad }[v];
  return (
    <Pressable
      accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [{ backgroundColor: bg, borderRadius: radius.md, paddingVertical: small ? 10 : 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 5, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}
    >
      {loading ? <ActivityIndicator color={fg} style={{ marginRight: 8 }} /> : icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16 }}>{title}</Text>
    </Pressable>
  );
};

export const Field = ({ label, hint, error, children }) => (
  <View style={{ marginBottom: 16 }}>
    {label ? <Text style={{ fontWeight: '700', fontSize: 14, color: colors.text, marginBottom: 6 }}>{label}</Text> : null}
    {hint ? <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>{hint}</Text> : null}
    {children}
    {error ? <Text style={{ color: colors.bad, fontSize: 12, marginTop: 5 }}>{error}</Text> : null}
  </View>
);

export const Input = ({ style, multiline, ...p }) => {
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      placeholderTextColor="#8a99a1" multiline={multiline} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={[{ borderWidth: 1.5, borderColor: focus ? colors.brand : colors.line, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, backgroundColor: '#fff', color: colors.text }, multiline && { minHeight: 90, textAlignVertical: 'top' }, style]}
      {...p}
    />
  );
};

export const Check = ({ label, checked, onPress, children }) => (
  <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked }} style={{ flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8 }}>
    <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: checked ? colors.brand : '#b5c4cb', backgroundColor: checked ? colors.brand : '#fff', alignItems: 'center', justifyContent: 'center', marginRight: 12, marginTop: 1 }}>
      {checked ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
    </View>
    <View style={{ flex: 1 }}>{label ? <Text style={{ fontSize: 15, color: colors.text, lineHeight: 21 }}>{label}</Text> : null}{children}</View>
  </Pressable>
);

export const Chip = ({ label, active, onPress, icon }) => (
  <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, marginRight: 8, borderWidth: 1, borderColor: active ? colors.brand : colors.line, backgroundColor: active ? colors.brand : '#fff', opacity: pressed ? 0.85 : 1 })}>
    {icon ? <Text style={{ marginRight: 6 }}>{icon}</Text> : null}
    <Text style={{ fontWeight: '600', color: active ? '#fff' : colors.text, fontSize: 14 }}>{label}</Text>
  </Pressable>
);

export const Pill = ({ label, tone = 'tint' }) => {
  const m = { tint: [colors.tint, colors.brand], ok: [colors.okBg, colors.ok], warn: [colors.warnBg, colors.accentDark] }[tone];
  return <Text style={{ backgroundColor: m[0], color: m[1], paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginRight: 6, marginBottom: 6, fontSize: 12, fontWeight: '600', overflow: 'hidden' }}>{label}</Text>;
};

export const Card = ({ children, style, onPress }) => {
  const base = [{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.line }, shadow, style];
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => [...base, { opacity: pressed ? 0.9 : 1 }]}>{children}</Pressable> : <View style={base}>{children}</View>;
};

export const Banner = ({ children, tone = 'info', icon }) => {
  const m = { info: [colors.tint, colors.brand, 'information-circle'], warn: [colors.warnBg, colors.accentDark, 'alert-circle'], ok: [colors.okBg, colors.ok, 'checkmark-circle'], bad: [colors.badBg, colors.bad, 'close-circle'] }[tone];
  return (
    <View style={{ backgroundColor: m[0], borderRadius: radius.md, padding: 12, marginBottom: 14, flexDirection: 'row' }}>
      <Ionicons name={icon || m[2]} size={20} color={m[1]} style={{ marginRight: 10, marginTop: 1 }} />
      <Text style={{ flex: 1, color: '#2a3a42', fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
};

export const Avatar = ({ name = '', size = 46 }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: '#fff', fontWeight: '800', fontSize: size / 2.8 }}>{name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')}</Text>
  </View>
);

export const Stars = ({ avg, count }) => {
  const r = Math.round(avg);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {[1, 2, 3, 4, 5].map((i) => <Ionicons key={i} name={i <= r ? 'star' : 'star-outline'} size={14} color={colors.accent} />)}
      <Text style={{ color: colors.muted, fontSize: 12, marginLeft: 6 }}>{avg} ({count})</Text>
    </View>
  );
};

export const Empty = ({ icon = 'search', title, text, children }) => (
  <View style={{ alignItems: 'center', padding: 24 }}>
    <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Ionicons name={icon} size={28} color={colors.brand} /></View>
    <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 6, textAlign: 'center' }}>{title}</Text>
    {text ? <Text style={{ color: colors.muted, textAlign: 'center', marginBottom: 10 }}>{text}</Text> : null}
    {children}
  </View>
);

// ---------- bottom-sheet picker (replaces the web-style dropdown)
export function Sheet({ visible, onClose, title, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(7,26,35,0.45)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '78%', paddingBottom: insets.bottom + 8 }}>
          <View style={{ alignItems: 'center', paddingTop: 10 }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#cfd9de' }} /></View>
          {title ? <Text style={{ fontSize: 18, fontWeight: '800', padding: 16, paddingBottom: 8 }}>{title}</Text> : null}
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function Select({ value, onChange, options, placeholder = 'Choose…', title, clearable, icon }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => (q ? options.filter((o) => o.toLowerCase().includes(q.toLowerCase())) : options), [options, q]);
  const pick = (v) => { onChange(v); setOpen(false); setQ(''); };
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 13, backgroundColor: '#fff', opacity: pressed ? 0.85 : 1 })}>
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} style={{ marginRight: 8 }} /> : null}
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, color: value ? colors.text : '#8a99a1' }}>{value || placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Sheet visible={open} onClose={() => { setOpen(false); setQ(''); }} title={title || placeholder}>
        {options.length > 8 ? <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}><Input value={q} onChangeText={setQ} placeholder="Search…" /></View> : null}
        <FlatList
          data={clearable ? ['', ...list] : list} keyExtractor={(o) => o || '_all'} keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable onPress={() => pick(item)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, backgroundColor: pressed ? colors.bg : '#fff' })}>
              <Text style={{ flex: 1, fontSize: 16, fontWeight: item === value ? '800' : '500', color: item === value ? colors.brand : colors.text }}>{item || placeholder}</Text>
              {item === value ? <Ionicons name="checkmark" size={20} color={colors.brand} /> : null}
            </Pressable>
          )}
          ListEmptyComponent={<Text style={{ padding: 20, color: colors.muted }}>Nothing found.</Text>}
        />
      </Sheet>
    </>
  );
}

// ---------- layout
export const TopBar = ({ title, subtitle, onBack, right, dark }) => {
  const insets = useSafeAreaInsets();
  const fg = dark ? '#fff' : colors.text;
  return (
    <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: dark ? colors.brandDark : colors.bg, flexDirection: 'row', alignItems: 'center' }}>
      {!onBack ? <Logo size={40} style={{ marginRight: 10 }} /> : null}
      {onBack ? <Pressable onPress={onBack} hitSlop={12} style={{ marginRight: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: dark ? 'rgba(255,255,255,0.14)' : '#fff', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={22} color={fg} /></Pressable> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: onBack ? 18 : 22, fontWeight: '800', color: fg }}>{title}</Text>
        {subtitle ? <Text style={{ color: dark ? '#b8d3dd' : colors.muted, fontSize: 13 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
};

export const Page = ({ children, refreshControl, contentStyle }) => (
  <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={[{ padding: 16, paddingBottom: 32 }, contentStyle]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshControl={refreshControl} showsVerticalScrollIndicator={false}>
    {children}
  </ScrollView>
);

// Progress bar for step-by-step flows
export const StepBar = ({ steps, current }) => (
  <View style={{ paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.bg }}>
    <View style={{ flexDirection: 'row', marginBottom: 8 }}>
      {steps.map((s, i) => <View key={s} style={{ flex: 1, height: 5, borderRadius: 3, marginRight: i < steps.length - 1 ? 5 : 0, backgroundColor: i <= current ? colors.brand : '#d5e0e5' }} />)}
    </View>
    <Text style={{ color: colors.muted, fontSize: 13 }}>Step {current + 1} of {steps.length} · <Text style={{ fontWeight: '800', color: colors.brand }}>{steps[current]}</Text></Text>
  </View>
);

// Sticky footer for flows: lifts above the keyboard, respects the home indicator
export const FlowFrame = ({ top, footer, children }) => {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      {top}
      {children}
      <View style={{ backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10) }}>{footer}</View>
    </KeyboardAvoidingView>
  );
};

// ---------- terms, outage, USSD
export function TermsModal({ visible, onClose }) {
  const [t, setT] = useState(null);
  useEffect(() => { if (visible && !t) api.terms().then(setT).catch(() => setT({ title: 'Terms & Conditions', sections: [], error: true })); }, [visible]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#fff' }}>
        <TopBar title={t?.title || 'Terms & Conditions'} subtitle={t?.subtitle} onBack={onClose} />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
          {!t ? <ActivityIndicator color={colors.brand} /> : t.error ? <Text>Could not load the terms. Check your connection.</Text> : (t.sections || []).map((sec, i) => (
            <View key={i} style={{ marginBottom: 14 }}>
              <Text style={{ fontWeight: '800', marginBottom: 4 }}>{sec.h}</Text>
              <Text style={{ lineHeight: 21, color: '#2a3a42' }}>{sec.p}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const BOOKING_TEMPLATE = `Hello Quick Connect Zambia, I would like to book a service provider.

Full name:
Phone number:
Service needed (e.g. plumber, driver, domestic help):
Town and area / landmark:
What I need done:
Date and time (or "today / urgent"):`;

export const Outage = ({ onRetry }) => (
  <View style={{ backgroundColor: colors.warnBg, borderColor: colors.warnLine, borderWidth: 1, borderRadius: radius.lg, padding: 16, marginVertical: 12 }}>
    <Text style={{ fontWeight: '800', fontSize: 16, marginBottom: 6 }}>We are updating Quick Connect Zambia right now.</Text>
    <Text style={{ marginBottom: 12, color: '#2a3a42' }}>You can still book. Tap the button, fill in the short WhatsApp message, and our dispatch desk will connect you with a provider.</Text>
    <Button title="Book via WhatsApp" icon="logo-whatsapp" onPress={() => Linking.openURL(`https://wa.me/260976392848?text=${encodeURIComponent(BOOKING_TEMPLATE)}`)} />
    {onRetry ? <Button title="Try again" secondary icon="refresh" onPress={onRetry} /> : null}
    <Text style={{ marginTop: 6, color: colors.muted }}>Or call 0976 392 848.</Text>
  </View>
);

export function UssdSteps({ meta, title = 'Pay by phone menu (USSD)', message, amount, reference, extra, onDone }) {
  const nets = meta.ussd?.networks || [];
  const [key, setKey] = useState(nets[0]?.key || '');
  const net = nets.find((n) => n.key === key);
  return (
    <View>
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 8 }}>{title}</Text>
      {message ? <Text style={{ color: colors.muted, marginBottom: 10 }}>{message}</Text> : null}
      <Card style={{ backgroundColor: colors.warnBg, borderColor: colors.warnLine }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>AMOUNT</Text>
        <Text style={{ fontSize: 28, fontWeight: '800' }}>K{Number(amount || 0).toLocaleString()}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>REFERENCE TO QUOTE</Text>
        <Text selectable style={{ fontSize: 20, fontWeight: '800', letterSpacing: 1 }}>{reference}</Text>
      </Card>
      <View style={{ flexDirection: 'row', marginBottom: 10 }}>{nets.map((n) => <Chip key={n.key} label={n.name} active={key === n.key} onPress={() => setKey(n.key)} />)}</View>
      {net ? (
        <Card>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>Send to {net.name}</Text>
          <Text selectable style={{ fontSize: 22, fontWeight: '800', color: colors.brand, marginVertical: 4 }}>{net.number}</Text>
          {net.accountName ? <Text style={{ color: colors.muted }}>Account name: {net.accountName}</Text> : null}
          <Text style={{ marginTop: 10, lineHeight: 22 }}>{net.steps}</Text>
        </Card>
      ) : null}
      <Banner>Using a button phone? These steps work on any phone: dial your network's mobile money code and follow the menu. Someone else paying for you? Ask them to quote the reference, or your NRC number (no slashes) or QCZ ID.{meta.ussd?.note ? ` ${meta.ussd.note}` : ''}</Banner>
      {extra}
      <Button title="I have paid. Done" onPress={onDone} />
      <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>Our team confirms your payment, usually within working hours.</Text>
    </View>
  );
}
