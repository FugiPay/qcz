import mongoose from 'mongoose';

// Optional portfolio photos of a provider's past work. Shown publicly only after staff approve them.
const schema = new mongoose.Schema(
  {
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
    approved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('WorkPhoto', schema);
