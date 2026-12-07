import mongoose from 'mongoose';
import { PROVIDER_STATUSES, MOMO_NETWORKS } from '../meta.js';

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    businessName: { type: String, trim: true, maxlength: 100 },
    category: { type: String, default: 'artisans', index: true }, // service line key
    nrc: { type: String, trim: true, maxlength: 20, select: false }, // optional number as typed; the NRC photos are the real KYC
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    altPhone: { type: String, trim: true, maxlength: 20 },
    city: { type: String, index: true }, // town
    area: { type: String, required: true, trim: true, maxlength: 100 },
    services: { type: [String], required: true, validate: (v) => v.length > 0 },
    details: { type: String, trim: true, maxlength: 400 },
    experienceYears: { type: Number, min: 0, max: 60 },
    // KYC
    momoNumber: { type: String, trim: true, maxlength: 20 },
    momoNetwork: { type: String, enum: MOMO_NETWORKS },
    guarantorName: { type: String, trim: true, maxlength: 100 },
    guarantorPhone: { type: String, trim: true, maxlength: 20 },
    agreedToTerms: { type: Boolean, required: true },
    acceptedStrikePolicy: { type: Boolean, default: false },
    // Staff controls
    status: { type: String, enum: PROVIDER_STATUSES, default: 'pending' },
    active: { type: Boolean, default: true }, // staff on/off switch: "Verified & Active"
    strikes: { type: Number, default: 0, min: 0, max: 3 },
    strikeLog: [{ at: Date, action: String, note: String, _id: false }],
    suspendedUntil: Date,
    // Prepaid wallet: money for pay-per-lead, plus prepaid bundle leads. Both roll over with no expiry.
    walletBalance: { type: Number, default: 0, min: 0 },
    bundleLeads: { type: Number, default: 0, min: 0 },
    ratingCount: { type: Number, default: 0, min: 0 },
    ratingSum: { type: Number, default: 0, min: 0 },
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.model('Provider', schema);
