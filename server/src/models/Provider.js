import mongoose from 'mongoose';
import { PROVIDER_STATUSES } from '../meta.js';

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    businessName: { type: String, trim: true, maxlength: 100 },
    nrc: { type: String, required: true, trim: true, maxlength: 20, select: false }, // verification only, never shown to clients
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    altPhone: { type: String, trim: true, maxlength: 20 },
    area: { type: String, required: true, trim: true, maxlength: 100 },
    services: { type: [String], required: true, validate: (v) => v.length > 0 },
    experienceYears: { type: Number, min: 0, max: 60 },
    momoNumber: { type: String, trim: true, maxlength: 20 },
    agreedToTerms: { type: Boolean, required: true },
    status: { type: String, enum: PROVIDER_STATUSES, default: 'pending' },
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.model('Provider', schema);
