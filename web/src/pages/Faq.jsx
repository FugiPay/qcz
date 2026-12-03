import React, { useState } from 'react';

// Content supplied by the client (QCZ_12_FAQ_Scripts_Copy_Paste_Pack). Keep wording as given.
// Each answer is an array of lines; lines starting with "• " render as bullets.
const TABS = [
  { id: 'clients', label: 'Clients', items: [
    ['How does Quick Connect Zambia (QCZ) work?', [
      "1. Visit qczambia.web.app, tap 'Request a Provider', select your town and service, and describe what you need.",
      '2. Tick the Terms & Conditions box and pay the K5 booking fee via MTN, Airtel, or Zamtel Mobile Money.',
      '3. Our dispatch team matches you with a KYC-verified provider and shares their direct contact so you can agree on job pricing and get started! (Note: QCZ is a connector, not an employer.)']],
    ['Why do I pay a K5 booking fee, and what if nobody is available?', [
      'The K5 booking fee confirms genuine requests and covers dispatch matching on qczambia.web.app. Zero-Loss Rollover Guarantee: If QCZ is unable to match your request with an available provider, your K5 automatically rolls over as a credit toward your next booking—you never lose your K5!']],
    ['How do I pay for the actual job, ride, or rental?', [
      'You negotiate and pay the actual service, transport, or rental fee directly to the service provider upon satisfactory completion. QCZ does not hold job money in escrow—your K5 on the app is strictly the connecting fee.']],
    ['What services and towns do you cover?', [
      'We cover 6 main categories (43 sub-services): 01. Artisans (plumbers, boreholes, geysers, electrical, solar, generators, welding, carpentry, appliance/AC, masonry/painting, mobile mechanics, DSTV/CCTV, fumigation), 02. Domestic Help (maids, nannies, gardeners, caregivers, cooks), 03. Errands & Day Work (market errands, RTSA/PACRA/ZRA queuing, parcels, loading, laundry, yard cleanup, farm piecework), 04. Transport (intercity 7-seaters, early-morning gate pickups, local rides, motorbike taxi, bicycle delivery, local & out-of-town cargo), 05. House & Apartment (rentals K500+/mo, boarding houses, commercial, short-stay, sales), and 06. For Hire & Events (generators, PA/lighting, tents/chairs, catering warmers, portable toilets, vehicles). Active in Lusaka and Mazabuka, with nationwide expansion underway!']],
    ['Why are provider phone numbers hidden on the directory?', [
      'To protect both clients and verified workers from spam and unrecorded arrangements, provider phone numbers stay hidden until you submit a confirmed request on qczambia.web.app. Once matched, QCZ releases direct contact details to both parties.']],
  ] },
  { id: 'providers', label: 'Providers', items: [
    ['How do I register as a provider and get KYC verified?', [
      "Tap 'Join as Provider' on qczambia.web.app (or message +260 976 392 848) and upload our 4-Slot Remote KYC:",
      '1. Clear Zambian NRC (Front & Back)',
      '2. Live Selfie holding your NRC next to your face',
      '3. Registered MTN, Airtel, or Zamtel MoMo Number (matching your NRC name)',
      "4. Trade Certificate, Valid Driver's License, or Work/Asset Photos.",
      'Once approved, fund your prepaid lead wallet and start receiving confirmed client jobs!']],
    ['How much does it cost for providers to get leads?', [
      'You only pay per confirmed client lead from a prepaid wallet—zero commission cuts on your earnings:',
      '• Artisans: K30/lead (K60 min. = 2 leads) | Monthly: K75 (3), K200 (10), K300 (20)',
      '• Domestic Help / Errands & Day Work: K5/worker lead (K20 min. = 4 leads) | Monthly: K50/mo (12)',
      '• Transport: K5 (intercity seat/local ride/gate pickup/bicycle & motorbike delivery/local cargo), K15 (out-of-town cargo) | Wallets: K25 Bike, K30 Motorbike, K50 Gen, K100, K200 | Monthly: K60/mo Bike, K80/mo Motorbike',
      '• House & Apartment: K50/lead (K100 min.) | Monthly: K250/mo',
      '• For Hire & Events: K20/lead small event (K40 min.), K40/lead heavy (K80 min.) | Monthly: K250/mo (10)']],
    ['Do my wallet credits or monthly bundle leads expire at month-end?', [
      'No—never! All unused prepaid wallet balances and unused monthly bundle leads roll over automatically at month-end. If your balance hits K0, dispatches simply pause until you top up again.']],
    ['What is the 3-Strike Accountability Policy?', [
      'To keep QCZ trusted across Zambia, all verified providers follow our 3-Strike Policy:',
      '• Strike 1: Formal written warning.',
      '• Strike 2: 7-day temporary suspension from receiving leads.',
      '• Strike 3: Permanent delisting and forfeiture of remaining wallet credits.']],
  ] },
  { id: 'hours', label: 'Hours & Corporate', items: [
    ['What are your working hours and Saturday rest schedule?', [
      '• Standard Dispatch Hours: Sun–Thu: 08:00 – 17:00 | Fri: 08:00 – 14:00',
      '• After-Hours Desk: Transport & Emergency requests are supported outside standard hours, EXCEPT during our weekly rest window (Fri 14:00 – Sat 18:00).',
      '• Saturday Rest Window (Fri 14:00 – Sat 18:00): Our team is off and reopens Saturday at 18:00. Requests submitted on qczambia.web.app during this window enter our priority queue and are attended to first when dispatch resumes at 18:00!']],
    ['Do you offer Corporate / Business accounts (B2B)?', [
      'Yes! Companies, NGOs, schools, clinics, and lodges can sign up for our B2B Corporate SLA Retainer at K5,000/month—giving your organization priority dispatch across all 6 service lines with individual K5 booking fees waived. Call or WhatsApp +260 976 392 848 to request an SLA agreement.']],
    ['How can I speak directly to QCZ Dispatch?', [
      'You can call or WhatsApp our Dispatch Desk during working hours on +260 976 392 848 or submit your request anytime at qczambia.web.app. (If messaging between Fri 14:00 and Sat 18:00, leave your message and we will respond promptly when we reopen Saturday at 18:00!)']],
  ] },
];

export default function Faq() {
  const [tab, setTab] = useState('clients');
  const [open, setOpen] = useState(null);
  const cur = TABS.find((t) => t.id === tab);
  return (
    <div className="container narrow faq">
      <div className="page-head"><h1>FAQs &amp; Help</h1><p>Quick answers about requests, payments, providers and our hours.</p></div>
      <div className="seg" role="tablist">
        {TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); setOpen(null); }}>{t.label}</button>)}
      </div>
      <div className="acc">
        {cur.items.map(([q, lines], i) => (
          <div key={q} className={`acc-item${open === i ? ' open' : ''}`}>
            <button className="acc-q" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><span>{q}</span><b>{open === i ? '−' : '+'}</b></button>
            {open === i && <div className="acc-a">{lines.map((l, k) => <p key={k} className={l.startsWith('• ') ? 'bul' : ''}>{l}</p>)}</div>}
          </div>
        ))}
      </div>
      <div className="note">
        <strong>Still need help?</strong>
        <p>Call or WhatsApp our Dispatch Desk on <a href="tel:0976392848">0976 392 848</a>, or <a href="#request">request a provider</a> any time.</p>
      </div>
    </div>
  );
}
