// Reset service lines and towns to the client's v4 defaults. DESTRUCTIVE for those two tables only:
//   npm run seed-lines
// Providers and requests are not touched, but any whose service names no longer exist need their services edited in Admin.
import 'dotenv/config';
import mongoose from 'mongoose';
import ServiceLine from './models/ServiceLine.js';
import Town from './models/Town.js';
import { ensureDefaults } from './services/lines.js';

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/qcz');
await ServiceLine.deleteMany({});
await Town.deleteMany({});
await ensureDefaults();
console.log('Service lines and towns reset to defaults');
await mongoose.disconnect();
