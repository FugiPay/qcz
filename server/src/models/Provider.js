import mongoose from 'mongoose';
import { CITIES, CATEGORY_IDS, PROVIDER_STATUSES, TIER_IDS } from '../meta.js';

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    businessName: { type: String, trim: true, maxlength: 100 },
    category: { type: String, enum: CATEGORY_IDS, default: 'artisans', index: true },
    nrc: { type: String, required: true, trim: true, maxlength: 20, select: false }, // verification only, never public
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    altPhone: { type: String, trim: true, maxlength: 20 },
    city: { type: String, enum: CITIES, index: true },
    area: { type: String, required: true, trim: true, maxlength: 100 },
    services: { type: [String], required: true, validate: (v) => v.length > 0 },
    details: { type: String, trim: true, maxlength: 400 }, // rates, availability, route and times
    experienceYears: { type: Number, min: 0, max: 60 },
    momoNumber: { type: String, trim: true, maxlength: 20 },
    agreedToTerms: { type: Boolean, required: true },
    status: { type: String, enum: PROVIDER_STATUSES, default: 'pending' },
    plan: { type: String, enum: TIER_IDS }, // subscription tier
    paidUntil: { type: Date }, // subscription end date
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.model('Provider', schema);
