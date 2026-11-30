import mongoose from 'mongoose';
import { CITIES, CATEGORY_IDS, STATUSES } from '../meta.js';

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    category: { type: String, enum: CATEGORY_IDS },
    city: { type: String, enum: CITIES, index: true },
    area: { type: String, required: true, trim: true, maxlength: 100 },
    landmark: { type: String, trim: true, maxlength: 200 },
    service: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    when: { type: String, required: true, trim: true },
    budget: { type: String, trim: true },
    status: { type: String, enum: STATUSES, default: 'new' },
    requestedProvider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider' }, // picked by the client from the directory
    matchedProvider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider' },
    connectionFee: { type: Number, default: 0 },
    feeStatus: { type: String, enum: ['none', 'due', 'paid'], default: 'none' },
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.model('Request', schema);
