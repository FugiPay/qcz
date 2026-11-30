import mongoose from 'mongoose';

// Simple ledger of money received by QCZ.
const schema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['connection', 'subscription'], required: true },
    amount: { type: Number, required: true, min: 0 },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider' },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request' },
    plan: String,
    txRef: { type: String, index: true },
    method: { type: String, enum: ['manual', 'flutterwave'], default: 'manual' },
    months: Number,
    note: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', schema);
