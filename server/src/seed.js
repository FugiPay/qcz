// Demo data for Quick Connect Zambia.
//   npm run seed            -> replaces previous demo data with a fresh set
//   npm run seed -- --clear -> removes demo data only
// Only documents whose notes start with "[seed]" are touched; real data is never deleted.
import 'dotenv/config';
import mongoose from 'mongoose';
import Provider from './models/Provider.js';
import Request from './models/Request.js';
import Payment from './models/Payment.js';
import { BILLING, categoryOf, cityOfText } from './meta.js';

// "Kaonga, Mazabuka" -> { city: 'Mazabuka', area: 'Kaonga' }
const place = (text) => { const city = cityOfText(text) || 'Other'; return { city, area: text.replace(new RegExp(`,?\\s*${city}\\s*$`, 'i'), '').trim() || text }; };

const TAG = '[seed]';
const daysAgo = (d, h = 0) => new Date(Date.now() - d * 864e5 - h * 36e5);
const daysAhead = (d) => new Date(Date.now() + d * 864e5);

// [category, name, services, area, details, extra]
const P = (category, fullName, services, area, details, extra = {}) => ({ category, fullName, services, area, details, status: 'verified', ...extra });

const providers = [
  P('artisans', 'Chanda Mwamba', ['Plumbing & Pipefitting'], 'Town Centre, Mazabuka', 'Leaks, blocked drains, geyser and tap installation.', { businessName: 'Mwamba Plumbing Works', experienceYears: 9, plan: 'standard', paidUntil: daysAhead(20) }),
  P('artisans', 'Joseph Banda', ['Electrical and Wiring', 'Solar & Backup Power'], 'Kaonga, Mazabuka', 'House wiring, DB boards, solar and inverter installs.', { businessName: 'Banda Electrical', experienceYears: 12, plan: 'premium', paidUntil: daysAhead(9) }),
  P('artisans', 'Patrick Zulu', ['Welding & Fabrication'], 'Nakambala, Mazabuka', 'Gates, burglar bars, steel doors and trailers.', { businessName: 'PZ Welding & Fabrication', experienceYears: 15, plan: 'basic', paidUntil: daysAgo(6) }),
  P('artisans', 'Grace Tembo', ['Painting & Tiling'], 'Highlanders, Mazabuka', 'Interior and exterior painting, floor and wall tiling.', { businessName: 'Tembo Paints & Tiles', experienceYears: 7, plan: 'basic', paidUntil: daysAhead(14) }),
  P('domestic', 'Mary Tembo', ['Maid / House help', 'Nanny / Childminder'], 'Hillside, Mazabuka', 'Live-out, Monday to Friday. References available.', { experienceYears: 6, plan: 'basic', paidUntil: daysAhead(11) }),
  P('domestic', 'Joseph Mulenga', ['Garden boy / Gardener'], 'Plan 2000, Mazabuka', 'Lawns, hedges, flower and vegetable beds. Weekends too.', { experienceYears: 4, plan: 'basic', paidUntil: daysAhead(25) }),
  P('domestic', 'Agnes Phiri', ['Cleaner', 'Laundry & Ironing'], 'Kaonga, Mazabuka', 'Once-off or weekly cleaning. Brings own supplies on request.', { experienceYears: 3, plan: 'basic', paidUntil: daysAhead(5) }),
  P('errands', 'Felix Nkhata', ['Errand runner', 'Delivery / Courier'], 'Town Centre, Mazabuka', 'On a motorbike. Errands and deliveries around Mazabuka town.', { plan: 'basic', paidUntil: daysAhead(17) }),
  P('errands', 'Esther Daka', ['Shopping & queueing'], 'Highlanders, Mazabuka', 'Bank, ZRA, utility and shop queues so you do not have to.', { plan: 'basic', paidUntil: daysAhead(8) }),
  P('transport', 'Peter Chileshe', ['Mazabuka → Lusaka', 'Lusaka → Mazabuka'], 'Town Centre, Mazabuka', 'Toyota Noah, 6 seats. Leaves Mazabuka most mornings around 06:00, returns from Lusaka at 15:00.', { plan: 'standard', paidUntil: daysAhead(22) }),
  P('transport', 'Lucy Mwale', ['Mazabuka → Lusaka'], 'Hillside, Mazabuka', 'Travelling to Lusaka every Friday at 07:00. Seats and small parcels.', { plan: 'basic', paidUntil: daysAhead(13) }),
  P('transport', 'Brian Katongo', ['Other trips / Hire'], 'Kabulonga, Lusaka', 'Car hire with driver for trips around Lusaka and the Southern Province.', { plan: 'basic', paidUntil: daysAhead(3) }),
  P('property', 'Ruth Banda', ['Houses for rent', 'Apartments'], 'Town Centre, Mazabuka', 'Houses, flats and rooms to rent in Mazabuka town and Hillside.', { businessName: 'Banda Properties', plan: 'premium', paidUntil: daysAhead(27) }),
  P('property', 'Daniel Moyo', ['Houses for sale'], 'Kaonga, Mazabuka', 'Houses for sale in Mazabuka and surrounding areas. Viewings by appointment.', { plan: 'basic', paidUntil: daysAhead(10) }),
  // Not in the public directory yet
  P('artisans', 'Kennedy Lungu', ['Appliance / Fridge / AC'], 'Plan 2000, Mazabuka', 'Fridge and AC repairs.', { status: 'pending', experienceYears: 5 }),
  P('domestic', 'Mutale Sakala', ['Maid / House help'], 'Kabulonga, Lusaka', 'Full-time or part-time.', { status: 'pending' }),
  P('artisans', 'Bwalya Chola', ['Electrical and Wiring'], 'Kaonga, Mazabuka', 'Wiring jobs.', { status: 'rejected' }),
].map((p, i) => ({
  ...p,
  ...place(p.area),
  nrc: `00000${i + 1}/00/1`,
  phone: `09700001${String(i).padStart(2, '0')}`,
  momoNumber: `09700001${String(i).padStart(2, '0')}`,
  agreedToTerms: true,
  notes: `${TAG} demo provider`,
  createdAt: daysAgo(40 - i * 2),
}));

// [name, service, area, description, when, budget, status, requestedBy?, feeStatus?]
const R = [
  ['Mary Phiri', 'Plumbing & Pipefitting', 'Town Centre, Mazabuka', 'Kitchen tap is leaking', 'Today - Urgent', 'K200 - K500', 'new', 'Chanda Mwamba'],
  ['Isaac Mulenga', 'Electrical and Wiring', 'Kaonga, Mazabuka', 'No power in two bedrooms, breaker keeps tripping', 'Today - Anytime', 'K500 - K2,000', 'new'],
  ['Ruth Daka', 'Painting & Tiling', 'Hillside, Mazabuka', '2-bedroom house needs painting inside', 'This week', 'K2,000 - K10,000', 'contacted', 'Grace Tembo'],
  ['Felix Mwansa', 'Garden boy / Gardener', 'Plan 2000, Mazabuka', 'Need someone to trim hedges and mow once a week', 'This week', 'Under K200', 'contacted'],
  ['Agnes Kasonde', 'Solar & Backup Power', 'Nakambala, Mazabuka', 'Install 3kW solar system for a shop', 'Not urgent', 'Over K10,000', 'matched', 'Joseph Banda', 'due', 'Joseph Banda'],
  ['Daniel Chola', 'Mazabuka → Lusaka', 'Town Centre, Mazabuka', 'One seat to Lusaka this Friday morning', 'This week', 'K200 - K500', 'matched', 'Lucy Mwale', 'paid', 'Lucy Mwale'],
  ['Esther Simwanza', 'Houses for rent', 'Town Centre, Mazabuka', 'Looking for a 2-bedroom house to rent near the town centre', 'This week', 'K2,000 - K10,000', 'matched', 'Ruth Banda', 'paid', 'Ruth Banda'],
  ['Peter Zimba', 'Errand runner', 'Highlanders, Mazabuka', 'Collect and pay a ZESCO bill, then drop a parcel', 'Tomorrow', 'Under K200', 'closed', 'Felix Nkhata', 'paid', 'Felix Nkhata'],
  ['Lucy Mwale Jr', 'Cleaner', 'Kaonga, Mazabuka', 'Deep clean after moving house', 'Tomorrow', 'K200 - K500', 'closed'],
  ['Brian Kapambwe', 'Maid / House help', 'Kabulonga, Lusaka', 'Part-time house help, three days a week', 'Not urgent', 'K500 - K2,000', 'new'],
];

async function main() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz');
  const tagged = { notes: new RegExp(`^\\${TAG}`) };
  const removed = [
    (await Provider.deleteMany(tagged)).deletedCount,
    (await Request.deleteMany(tagged)).deletedCount,
    (await Payment.deleteMany(tagged)).deletedCount,
  ];
  console.log(`Removed ${removed[0]} demo providers, ${removed[1]} demo requests, ${removed[2]} demo payments`);
  if (process.argv.includes('--clear')) return mongoose.disconnect();

  const created = await Provider.insertMany(providers);
  const byName = Object.fromEntries(created.map((p) => [p.fullName, p]));
  const payments = [];

  // Subscription payments for every provider that has a plan
  created.filter((p) => p.plan).forEach((p, i) =>
    payments.push({ kind: 'subscription', amount: ({ basic: 100, standard: 250, premium: 500 })[p.plan], provider: p._id, plan: p.plan, months: 1, note: `${TAG} demo subscription`, createdAt: daysAgo(10 + i) })
  );

  const requests = R.map(([fullName, service, area, description, when, budget, status, requested, feeStatus, matched], i) => ({
    fullName, service, ...place(area), description, when, budget, status,
    category: categoryOf(service),
    phone: `09700002${String(i).padStart(2, '0')}`,
    requestedProvider: requested ? byName[requested]?._id : undefined,
    matchedProvider: matched ? byName[matched]?._id : undefined,
    connectionFee: feeStatus ? BILLING.connectionFee : 0,
    feeStatus: feeStatus || 'none',
    notes: `${TAG} demo request`,
    createdAt: daysAgo(Math.floor(i / 2), i * 3),
  }));
  const inserted = await Request.insertMany(requests);
  inserted.filter((r) => r.feeStatus === 'paid').forEach((r) =>
    payments.push({ kind: 'connection', amount: BILLING.connectionFee, request: r._id, provider: r.matchedProvider, note: `${TAG} demo connection fee`, createdAt: daysAgo(1) })
  );
  await Payment.insertMany(payments);

  console.log(`Seeded ${created.length} providers (${created.filter((p) => p.status === 'verified').length} visible in the directory), ${inserted.length} requests, ${payments.length} payments`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
