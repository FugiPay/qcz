import mongoose from 'mongoose';
import { KYC_SLOTS } from '../meta.js';

// Provider ID documents. Never returned by any public route; staff only.
const schema = new mongoose.Schema(
  {
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
    slot: { type: String, enum: KYC_SLOTS, required: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export default mongoose.model('KycFile', schema);
