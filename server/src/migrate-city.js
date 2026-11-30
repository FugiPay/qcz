// One-off: fill in `city` on existing providers and requests by looking for a city name in their area text.
//   npm run migrate-city          -> only documents that have no city yet; anything it cannot work out is listed
import 'dotenv/config';
import mongoose from 'mongoose';
import Provider from './models/Provider.js';
import Request from './models/Request.js';
import { cityOfText } from './meta.js';

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz');
for (const [name, Model] of [['providers', Provider], ['requests', Request]]) {
  const docs = await Model.find({ $or: [{ city: { $exists: false } }, { city: null }] });
  let done = 0; const unknown = [];
  for (const d of docs) {
    const city = cityOfText(`${d.area} ${d.landmark || ''}`);
    if (city) { d.city = city; await d.save({ validateModifiedOnly: true }); done++; } else unknown.push(`${d.fullName} (${d.area})`);
  }
  console.log(`${name}: ${done} updated, ${unknown.length} need a city set by hand`);
  unknown.forEach((u) => console.log('   -', u));
}
await mongoose.disconnect();
