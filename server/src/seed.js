// Demo data for Quick Connect Zambia.
//   npm run seed          -> replaces previous demo data with a fresh set
//   npm run seed -- --clear -> removes demo data only
// Only documents whose notes start with "[seed]" are touched; real submissions are never deleted.
import 'dotenv/config';
import mongoose from 'mongoose';
import Provider from './models/Provider.js';
import Request from './models/Request.js';

const TAG = '[seed]';
const daysAgo = (d, h = 0) => new Date(Date.now() - d * 864e5 - h * 36e5);

const AREAS = ['Town Centre, Mazabuka', 'Kaonga, Mazabuka', 'Hillside, Mazabuka', 'Nakambala, Mazabuka', 'Highlanders, Mazabuka', 'Plan 2000, Mazabuka', 'Kabulonga, Lusaka', 'Chilanga'];
const providers = [
  { fullName: 'Chanda Mwamba', businessName: 'Mwamba Plumbing Works', services: ['Plumbing & Pipefitting'], area: AREAS[0], experienceYears: 9, status: 'verified' },
  { fullName: 'Joseph Banda', businessName: 'Banda Electrical', services: ['Electrical and Wiring', 'Solar & Backup Power'], area: AREAS[1], experienceYears: 12, status: 'verified' },
  { fullName: 'Misozi Phiri', services: ['Carpentry & Joining'], area: AREAS[2], experienceYears: 6, status: 'verified' },
  { fullName: 'Patrick Zulu', businessName: 'PZ Welding & Fabrication', services: ['Welding & Fabrication'], area: AREAS[3], experienceYears: 15, status: 'verified' },
  { fullName: 'Grace Tembo', businessName: 'Tembo Paints & Tiles', services: ['Painting & Tiling'], area: AREAS[4], experienceYears: 7, status: 'verified' },
  { fullName: 'Kennedy Lungu', services: ['Appliance / Fridge / AC'], area: AREAS[5], experienceYears: 5, status: 'pending' },
  { fullName: 'Mutale Sakala', services: ['General Handyman', 'Painting & Tiling'], area: AREAS[6], experienceYears: 3, status: 'pending' },
  { fullName: 'Bwalya Chola', services: ['Electrical and Wiring'], area: AREAS[1], experienceYears: 2, status: 'rejected' },
].map((p, i) => ({
  ...p,
  nrc: `00000${i + 1}/00/1`,
  phone: `097000010${i + 1}`,
  momoNumber: `097000010${i + 1}`,
  agreedToTerms: true,
  notes: `${TAG} demo provider`,
  createdAt: daysAgo(20 - i * 2),
}));

const requests = [
  { fullName: 'Mary Phiri', service: 'Plumbing & Pipefitting', area: AREAS[0], landmark: 'Near the main market', description: 'Kitchen tap is leaking', when: 'Today - Urgent', budget: 'K200 - K500', status: 'new' },
  { fullName: 'Isaac Mulenga', service: 'Electrical and Wiring', area: AREAS[1], description: 'No power in two bedrooms, breaker keeps tripping', when: 'Today - Anytime', budget: 'K500 - K2,000', status: 'new' },
  { fullName: 'Ruth Daka', service: 'Painting & Tiling', area: AREAS[2], landmark: 'House 12, behind the school', description: '2-bedroom house needs painting inside', when: 'This week', budget: 'K2,000 - K10,000', status: 'contacted' },
  { fullName: 'Felix Nkhata', service: 'Appliance / Fridge / AC', area: AREAS[5], description: 'Fridge not cooling', when: 'Tomorrow', budget: 'K200 - K500', status: 'contacted' },
  { fullName: 'Agnes Kasonde', service: 'Solar & Backup Power', area: AREAS[3], description: 'Install 3kW solar system for a shop', when: 'Not urgent', budget: 'Over K10,000', status: 'matched' },
  { fullName: 'Daniel Moyo', service: 'Welding & Fabrication', area: AREAS[4], description: 'Make a security gate and window burglar bars', when: 'This week', budget: 'K2,000 - K10,000', status: 'matched' },
  { fullName: 'Esther Simwanza', service: 'Carpentry & Joining', area: AREAS[0], description: 'Repair wardrobe doors and fit a new kitchen cabinet', when: 'Tomorrow', budget: 'K500 - K2,000', status: 'closed' },
  { fullName: 'Peter Chileshe', service: 'General Handyman', area: AREAS[7], description: 'Fix gate lock and hang curtain rails', when: 'Not urgent', status: 'closed' },
  { fullName: 'Lucy Mwale', service: 'Plumbing & Pipefitting', area: AREAS[2], description: 'Blocked toilet and slow drain', when: 'Today - Urgent', budget: 'Under K200', status: 'closed' },
  { fullName: 'Brian Katongo', service: 'Electrical and Wiring', area: AREAS[6], description: 'Rewire a small office, 6 sockets and lights', when: 'This week', budget: 'K2,000 - K10,000', status: 'new' },
].map((r, i) => ({
  ...r,
  phone: `097000020${String(i).padStart(2, '0')}`,
  notes: `${TAG} demo request`,
  createdAt: daysAgo(Math.floor(i / 2), i * 3),
}));

async function main() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz');
  const tagged = { notes: new RegExp(`^\\${TAG}`) };
  const removedP = (await Provider.deleteMany(tagged)).deletedCount;
  const removedR = (await Request.deleteMany(tagged)).deletedCount;
  console.log(`Removed ${removedP} demo providers and ${removedR} demo requests`);

  if (!process.argv.includes('--clear')) {
    const created = await Provider.insertMany(providers);
    // Link some requests to the verified artisan who offers that service, as if picked from the directory.
    const linked = requests.map((r, i) => {
      const match = created.find((p) => p.status === 'verified' && p.services.includes(r.service));
      return match && i % 2 === 0 ? { ...r, requestedProvider: match._id } : r;
    });
    await Request.insertMany(linked);
    console.log(`Seeded ${providers.length} providers and ${requests.length} requests`);
  }
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
