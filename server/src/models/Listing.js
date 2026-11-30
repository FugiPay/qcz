import mongoose from 'mongoose';
import { CATEGORY_IDS, LISTING_STATUSES } from '../meta.js';

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    businessName: { type: String, trim: true, maxlength: 100 },
    category: { type: String, enum: CATEGORY_IDS, required: true, index: true },
    services: { type: [String], required: true, validate: (v) => v.length > 0 },
    area: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 }, // shown publicly
    whatsapp: { type: String, trim: true, maxlength: 20 }, // shown publicly, falls back to phone
    details: { type: String, trim: true, maxlength: 400 }, // rates, availability, route and times, etc.
    experienceYears: { type: Number, min: 0, max: 60 },
    nrc: { type: String, trim: true, maxlength: 20, select: false }, // optional, for verification only, never public
    consentPublic: { type: Boolean, required: true },
    status: { type: String, enum: LISTING_STATUSES, default: 'pending', index: true },
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.model('Listing', schema);
