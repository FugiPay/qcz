// Demo listings for the Quick Connect Zambia directory.
//   npm run seed            -> replaces previous demo data with a fresh set
//   npm run seed -- --clear -> removes demo data only
// Only documents whose notes start with "[seed]" are touched; real listings are never deleted.
import 'dotenv/config';
import mongoose from 'mongoose';
import Listing from './models/Listing.js';

const TAG = '[seed]';
const daysAgo = (d) => new Date(Date.now() - d * 864e5);

const L = (category, fullName, services, area, details, extra = {}) => ({ category, fullName, services, area, details, status: 'verified', ...extra });

const data = [
  // Artisans
  L('artisans', 'Chanda Mwamba', ['Plumbing & Pipefitting'], 'Town Centre, Mazabuka', 'Leaks, blocked drains, geyser and tap installation. Same-day call-outs.', { businessName: 'Mwamba Plumbing Works', experienceYears: 9 }),
  L('artisans', 'Joseph Banda', ['Electrical and Wiring', 'Solar & Backup Power'], 'Kaonga, Mazabuka', 'House wiring, DB boards, solar and inverter installs.', { businessName: 'Banda Electrical', experienceYears: 12 }),
  L('artisans', 'Patrick Zulu', ['Welding & Fabrication'], 'Nakambala, Mazabuka', 'Gates, burglar bars, steel doors and trailers.', { businessName: 'PZ Welding & Fabrication', experienceYears: 15 }),
  L('artisans', 'Grace Tembo', ['Painting & Tiling'], 'Highlanders, Mazabuka', 'Interior and exterior painting, floor and wall tiling.', { businessName: 'Tembo Paints & Tiles', experienceYears: 7 }),
  // Domestic help
  L('domestic', 'Mary Tembo', ['Maid / House help', 'Nanny / Childminder'], 'Hillside, Mazabuka', 'Live-out, Monday to Friday. References available.', { experienceYears: 6 }),
  L('domestic', 'Joseph Mulenga', ['Garden boy / Gardener'], 'Plan 2000, Mazabuka', 'Lawns, hedges, flower and vegetable beds. Available weekends too.', { experienceYears: 4 }),
  L('domestic', 'Agnes Phiri', ['Cleaner', 'Laundry & Ironing'], 'Kaonga, Mazabuka', 'Once-off or weekly cleaning. Brings own supplies on request.', { experienceYears: 3 }),
  // Errands
  L('errands', 'Felix Nkhata', ['Errand runner', 'Delivery / Courier'], 'Town Centre, Mazabuka', 'On a motorbike. Deliveries and errands around Mazabuka town.', {}),
  L('errands', 'Esther Daka', ['Shopping & queueing'], 'Highlanders, Mazabuka', 'Bank, ZRA, utility and shop queues so you do not have to.', {}),
  // Transport
  L('transport', 'Peter Chileshe', ['Mazabuka → Lusaka', 'Lusaka → Mazabuka'], 'Town Centre, Mazabuka', 'Toyota Noah, 6 seats. Leaves Mazabuka most mornings around 06:00, returns from Lusaka at 15:00. Call to book a seat.', {}),
  L('transport', 'Lucy Mwale', ['Mazabuka → Lusaka'], 'Hillside, Mazabuka', 'Travelling to Lusaka every Friday at 07:00. Seats and small parcels.', {}),
  L('transport', 'Brian Katongo', ['Other trips / Hire'], 'Kabulonga, Lusaka', 'Car hire with driver for trips around Lusaka and the Southern Province.', {}),
  // Houses & apartments
  L('property', 'Ruth Banda', ['Houses for rent', 'Apartments'], 'Town Centre, Mazabuka', 'Houses, flats and rooms to rent in Mazabuka town and Hillside.', { businessName: 'Banda Properties' }),
  L('property', 'Daniel Moyo', ['Houses for sale'], 'Kaonga, Mazabuka', 'Houses for sale in Mazabuka and surrounding areas. Viewings by appointment.', {}),
  // Not shown publicly
  L('artisans', 'Kennedy Lungu', ['Appliance / Fridge / AC'], 'Plan 2000, Mazabuka', 'Fridge and AC repairs.', { status: 'pending', experienceYears: 5 }),
  L('domestic', 'Mutale Sakala', ['Maid / House help'], 'Kabulonga, Lusaka', 'Full-time or part-time.', { status: 'pending' }),
  L('artisans', 'Bwalya Chola', ['Electrical and Wiring'], 'Kaonga, Mazabuka', 'Wiring jobs.', { status: 'rejected' }),
].map((l, i) => ({
  ...l,
  phone: `09700001${String(i).padStart(2, '0')}`,
  whatsapp: i % 3 === 0 ? undefined : `09700001${String(i).padStart(2, '0')}`,
  consentPublic: true,
  notes: `${TAG} demo listing`,
  createdAt: daysAgo(30 - i),
}));

async function main() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz');
  const tagged = { notes: new RegExp(`^\\${TAG}`) };
  const removed = (await Listing.deleteMany(tagged)).deletedCount;
  // Clean up demo data left by the earlier matching-service version of the app
  const legacy = await Promise.all(['providers', 'requests'].map((c) => mongoose.connection.db.collection(c).deleteMany(tagged).then((r) => r.deletedCount)));
  console.log(`Removed ${removed} demo listings (and ${legacy[0] + legacy[1]} legacy demo records)`);

  if (!process.argv.includes('--clear')) {
    await Listing.insertMany(data);
    console.log(`Seeded ${data.length} listings (${data.filter((d) => d.status === 'verified').length} visible in the directory)`);
  }
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
