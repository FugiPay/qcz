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

const providers = [
  { fullName: 'Chanda Mwamba', businessName: 'Mwamba Plumbing Works', services: ['Plumbing & Pipefitting'], area: 'Town Center', experienceYears: 9, status: 'verified' },
  { fullName: 'Joseph Banda', businessName: 'Banda Electrical', services: ['Electrical and Wiring', 'Solar & Backup Power'], area: 'Kaonga / Namulonga', experienceYears: 12, status: 'verified' },
  { fullName: 'Misozi Phiri', services: ['Carpentry & Joining'], area: 'Hillside / Hillside Extension', experienceYears: 6, status: 'verified' },
  { fullName: 'Patrick Zulu', businessName: 'PZ Welding & Fabrication', services: ['Welding & Fabrication'], area: 'Nakambala / Kapufi', experienceYears: 15, status: 'verified' },
  { fullName: 'Grace Tembo', businessName: 'Tembo Paints & Tiles', services: ['Painting & Tiling'], area: 'High landers / Changa changa', experienceYears: 7, status: 'verified' },
  { fullName: 'Kennedy Lungu', services: ['Appliance / Fridge / AC'], area: 'KLB / Plan 2000', experienceYears: 5, status: 'pending' },
  { fullName: 'Mutale Sakala', services: ['General Handyman', 'Painting & Tiling'], area: 'Town Center', experienceYears: 3, status: 'pending' },
  { fullName: 'Bwalya Chola', services: ['Electrical and Wiring'], area: 'Kaonga / Namulonga', experienceYears: 2, status: 'rejected' },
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
  { fullName: 'Mary Phiri', service: 'Plumbing & Pipefitting', area: 'Town Center', landmark: 'Near Shoprite', description: 'Kitchen tap is leaking', when: 'Today - Urgent', budget: 'K200 - K500', status: 'new' },
  { fullName: 'Isaac Mulenga', service: 'Electrical and Wiring', area: 'Kaonga / Namulonga', description: 'No power in two bedrooms, breaker keeps tripping', when: 'Today - Anytime', budget: 'K500 - K2,000', status: 'new' },
  { fullName: 'Ruth Daka', service: 'Painting & Tiling', area: 'Hillside / Hillside Extension', landmark: 'House 12, behind the school', description: '2-bedroom house needs painting inside', when: 'This week', budget: 'K2,000 - K10,000', status: 'contacted' },
  { fullName: 'Felix Nkhata', service: 'Appliance / Fridge / AC', area: 'KLB / Plan 2000', description: 'Fridge not cooling', when: 'Tomorrow', budget: 'K200 - K500', status: 'contacted' },
  { fullName: 'Agnes Kasonde', service: 'Solar & Backup Power', area: 'Nakambala / Kapufi', description: 'Install 3kW solar system for a shop', when: 'Not urgent', budget: 'Over K10,000', status: 'matched' },
  { fullName: 'Daniel Moyo', service: 'Welding & Fabrication', area: 'High landers / Changa changa', description: 'Make a security gate and window burglar bars', when: 'This week', budget: 'K2,000 - K10,000', status: 'matched' },
  { fullName: 'Esther Simwanza', service: 'Carpentry & Joining', area: 'Town Center', description: 'Repair wardrobe doors and fit a new kitchen cabinet', when: 'Tomorrow', budget: 'K500 - K2,000', status: 'closed' },
  { fullName: 'Peter Chileshe', service: 'General Handyman', area: 'Kaonga / Namulonga', description: 'Fix gate lock and hang curtain rails', when: 'Not urgent', status: 'closed' },
  { fullName: 'Lucy Mwale', service: 'Plumbing & Pipefitting', area: 'Hillside / Hillside Extension', description: 'Blocked toilet and slow drain', when: 'Today - Urgent', budget: 'Under K200', status: 'closed' },
  { fullName: 'Brian Katongo', service: 'Electrical and Wiring', area: 'Town Center', description: 'Rewire a small office, 6 sockets and lights', when: 'This week', budget: 'K2,000 - K10,000', status: 'new' },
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
    await Provider.insertMany(providers);
    await Request.insertMany(requests);
    console.log(`Seeded ${providers.length} providers and ${requests.length} requests`);
  }
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
