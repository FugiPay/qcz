// Demo data for Quick Connect Zambia.
//   npm run seed            -> replaces previous demo data with a fresh set
//   npm run seed -- --clear -> removes demo data only
// Only documents whose notes start with "[seed]" are touched; real data is never deleted.
import 'dotenv/config';
import mongoose from 'mongoose';
import Provider from './models/Provider.js';
import Request from './models/Request.js';
import Payment from './models/Payment.js';
import { BILLING } from './meta.js';
import { ensureDefaults } from './services/lines.js';

const TAG = '[seed]';
const daysAgo = (d, h = 0) => new Date(Date.now() - d * 864e5 - h * 36e5);

// [category, name, services, town, area, details, extra]
const P = (category, fullName, services, city, area, details, extra = {}) => ({ category, fullName, services, city, area, details, status: 'verified', momoNumber: '0970000000', momoNetwork: 'MTN', guarantorName: 'Demo Guarantor', guarantorPhone: '0970000001', acceptedStrikePolicy: true, ...extra });

const providers = [
  P('artisans', 'Chanda Mwamba', ['Plumbing & Leak Repairs', 'Geyser Installation & Repairs'], 'Mazabuka', 'Town Centre', 'Leaks, blocked drains, geyser and tap installation.', { businessName: 'Mwamba Plumbing Works', experienceYears: 9, walletBalance: 150 }),
  P('artisans', 'Joseph Banda', ['House Wiring & Electrical Repairs', 'Solar Power & Inverter Systems'], 'Mazabuka', 'Kaonga', 'House wiring, DB boards, solar and inverter installs.', { businessName: 'Banda Electrical', experienceYears: 12, bundleLeads: 8, walletBalance: 60 }),
  P('artisans', 'Patrick Zulu', ['Welding, Gates & Burglar Bars'], 'Mazabuka', 'Nakambala', 'Gates, burglar bars, steel doors and trailers.', { businessName: 'PZ Welding & Fabrication', experienceYears: 15, walletBalance: 0 }), // wallet empty: dispatch paused
  P('artisans', 'Grace Tembo', ['Bricklaying, Tiling & Painting'], 'Mazabuka', 'Highlanders', 'Interior and exterior painting, floor and wall tiling.', { businessName: 'Tembo Paints & Tiles', experienceYears: 7, walletBalance: 90 }),
  P('artisans', 'Moses Chilufya', ['Plumbing & Leak Repairs', 'Borehole Drilling & Pump Repairs'], 'Lusaka', 'Kabulonga', 'Plumbing and borehole pump repairs across Lusaka.', { experienceYears: 10, walletBalance: 120 }),
  P('domestic', 'Mary Tembo', ['Day / Live-Out Maids & Cleaners', 'Nannies & Childminders'], 'Mazabuka', 'Hillside', 'Live-out, Monday to Friday. References available.', { experienceYears: 6, bundleLeads: 12 }),
  P('domestic', 'Joseph Mulenga', ['Gardeners & Yard Caretakers'], 'Mazabuka', 'Plan 2000', 'Lawns, hedges, flower and vegetable beds. Weekends too.', { experienceYears: 4, walletBalance: 20 }),
  P('errands', 'Felix Nkhata', ['Town & Market Shopping Errands', 'Local Parcel & Document Drop-Offs'], 'Mazabuka', 'Town Centre', 'On a motorbike. Errands and deliveries around Mazabuka town.', { walletBalance: 25 }),
  P('errands', 'Brian Sakala', ['Truck Loading & Offloading Workers', 'House, Yard & Bush Cleanup'], 'Mazabuka', 'Nakambala', 'Team of four loaders. Day work and moving help.', { walletBalance: 40 }),
  P('transport', 'Kennedy Lungu', ['Intercity 7-Seater Passenger Vans', 'Early-Morning Door-to-Door Home/Gate Pickup'], 'Mazabuka', 'Town Centre', 'Mazabuka to Lusaka daily, 05:30 and 07:00 with home pickup.', { businessName: 'KL Express', experienceYears: 8, walletBalance: 50 }),
  P('transport', 'Isaac Daka', ['Motorbike Taxi (Boda-Boda) & Express Rides'], 'Mazabuka', 'Kaonga', 'Fast rides around town, deliveries on request.', { walletBalance: 30 }),
  P('transport', 'Ruth Mumba', ['Local Town Rides & Airport Transfers'], 'Lusaka', 'Woodlands', 'Saloon car, airport and town transfers in Lusaka.', { walletBalance: 50 }),
  P('property', 'Alick Hamoonga', ['Residential Houses for Rent', 'Student & Worker Boarding Houses'], 'Mazabuka', 'Town Centre', 'Houses and boarding rooms around Mazabuka.', { businessName: 'Hamoonga Properties', experienceYears: 6, walletBalance: 200 }),
  P('property', 'Esther Zimba', ['Residential Houses for Rent', 'Verified Houses & Plots for Sale'], 'Lusaka', 'Kabulonga', 'Houses to rent and buy in the eastern suburbs.', { walletBalance: 100 }),
  P('hire', 'Gift Mwila', ['Tents, Marquees, Chairs & Folding Tables', 'Catering Dishes, Chafing Warmers & Beverage Urns'], 'Mazabuka', 'Town Centre', 'Tents, chairs and catering gear for weddings and funerals.', { businessName: 'Mwila Event Hire', walletBalance: 80 }),
  P('hire', 'Peter Kunda', ['Silent Generators & Power Backup Units', 'PA Sound Systems, Microphones & Event Lighting'], 'Lusaka', 'Chilenje', 'Silent gensets and PA systems with delivery.', { walletBalance: 120 }),
  P('artisans', 'Naomi Chibwe', ['Fridge, Stove & AC Repairs'], 'Mazabuka', 'Kaonga', 'Appliance repair. Documents submitted.', { status: 'pending' }),
  P('domestic', 'Lameck Phiri', ['Live-In Maids & Housekeepers'], 'Mazabuka', 'Hillside', 'Awaiting verification.', { status: 'pending' }),
  P('transport', 'Davies Tembo', ['Bicycle Delivery & Light Parcel Courier'], 'Lusaka', 'Matero', 'Rejected: documents did not match.', { status: 'rejected' }),
].map((p, i) => ({ ...p, phone: `09700001${String(i).padStart(2, '0')}`, agreedToTerms: true, notes: `${TAG} demo provider` }));

// [fullName, category, service, town, area, description, details, quantity, status, requestedProviderName, matchedProviderName, bookingStatus]
const R = [
  ['Mary Phiri', 'artisans', 'Plumbing & Leak Repairs', 'Mazabuka', 'Town Centre', 'Kitchen tap leaking badly, water everywhere.', { urgency: 'Emergency (today)' }, 1, 'new', 'Chanda Mwamba', null, 'paid'],
  ['Agnes Kasonde', 'domestic', 'Day / Live-Out Maids & Cleaners', 'Mazabuka', 'Kaonga', 'Need a maid 3 days a week.', { arrangement: 'Day / Live-Out', startDate: '2026-12-08' }, 1, 'new', null, null, 'paid'],
  ['Brian Mwale', 'errands', 'RTSA, PACRA & ZRA Queuing', 'Mazabuka', 'Nakambala', 'Renew road tax and fitness certificate.', { workers: '1', duration: 'Half Day' }, 1, 'contacted', null, null, 'paid'],
  ['Tendai Moyo', 'transport', 'Intercity 7-Seater Passenger Vans', 'Mazabuka', 'Town Centre', '2 seats to Lusaka tomorrow morning.', { pickupType: 'Home / Gate pickup', seats: '2', dateTime: '2026-12-04T05:30' }, 2, 'matched', 'Kennedy Lungu', 'Kennedy Lungu', 'paid'],
  ['Chilufya Bwalya', 'property', 'Student & Worker Boarding Houses', 'Mazabuka', 'Hillside', 'Boarding room for a student near the main road.', { budget: 'K500–K1,500' }, 1, 'new', null, null, 'credit'],
  ['Natasha Sichone', 'hire', 'Tents, Marquees, Chairs & Folding Tables', 'Mazabuka', 'Plan 2000', '50-seater tent and 50 chairs for Saturday.', { equipment: 'Tent, chairs', quantity: '50', startDate: '2026-12-12', duration: '1 day', delivery: 'Delivery to me' }, 1, 'contacted', 'Gift Mwila', null, 'paid'],
  ['Mutale Chanda', 'artisans', 'House Wiring & Electrical Repairs', 'Mazabuka', 'Kaonga', 'Sockets in the lounge not working.', { urgency: 'Within 24 hours' }, 1, 'matched', null, 'Joseph Banda', 'paid'],
  ['Kabwe Mutemwa', 'artisans', 'Borehole Drilling & Pump Repairs', 'Lusaka', 'Roma', 'Submersible pump stopped pumping this morning.', { urgency: 'Within 24 hours' }, 1, 'closed', null, null, 'paid'],
].map(([fullName, category, service, city, area, description, details, quantity, status, req, match, bookingStatus], i) => ({
  fullName, category, service, city, area, description, details, quantity, status, bookingStatus, bookingFee: BILLING.bookingFee,
  phone: `09700002${String(i).padStart(2, '0')}`, _req: req, _match: match, notes: `${TAG} demo request`, createdAt: daysAgo(Math.floor(i / 2), i * 3),
}));

async function main() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz');
  await ensureDefaults();
  const tagged = { notes: new RegExp(`^\\${TAG}`) };
  const removed = [(await Provider.deleteMany(tagged)).deletedCount, (await Request.deleteMany(tagged)).deletedCount, (await Payment.deleteMany(tagged)).deletedCount];
  console.log(`Removed ${removed[0]} demo providers, ${removed[1]} demo requests, ${removed[2]} demo payments`);
  if (process.argv.includes('--clear')) return mongoose.disconnect();

  const created = await Provider.insertMany(providers);
  const byName = Object.fromEntries(created.map((p) => [p.fullName, p]));
  const payments = created.filter((p) => p.walletBalance || p.bundleLeads).map((p, i) => ({ kind: 'topup', amount: p.walletBalance || 0, walletDelta: p.walletBalance, leadsDelta: p.bundleLeads, provider: p._id, note: `${TAG} demo wallet top-up`, createdAt: daysAgo(10 + i) }));

  const docs = R.map(({ _req, _match, ...r }) => ({ ...r, requestedProvider: _req ? byName[_req]?._id : undefined, matchedProvider: _match ? byName[_match]?._id : undefined, matchedAt: _match ? daysAgo(0, 2) : undefined }));
  const inserted = await Request.insertMany(docs);
  inserted.filter((r) => r.bookingStatus === 'paid').forEach((r) => payments.push({ kind: 'booking', amount: BILLING.bookingFee, request: r._id, note: `${TAG} demo booking fee`, createdAt: r.createdAt }));
  await Payment.insertMany(payments);

  console.log(`Seeded ${created.length} providers (${created.filter((p) => p.status === 'verified').length} visible in the directory), ${inserted.length} requests, ${payments.length} ledger entries`);
  console.log('Note: demo providers have no ID photos, because the photos are uploaded through the join form.');
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
