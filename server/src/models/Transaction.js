import mongoose from 'mongoose';

// One document per Flutterwave payment attempt. txRef is our unique reference sent to Flutterwave.
const schema = new mongoose.Schema(
  {
    txRef: { type: String, required: true, unique: true },
    purpose: { type: String, enum: ['booking', 'topup', 'plan'], required: true },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, required: true },
    status: { type: String, enum: ['pending', 'successful', 'failed'], default: 'pending' },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider' },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request' },
    planKey: String,
    planName: String,
    leads: Number,
    flwId: String,
    gatewayFee: { type: Number, default: 0 }, // what Flutterwave charged on this payment
    feePaidBy: { type: String, enum: ['client', 'qcz', ''], default: '' },
    paidAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('Transaction', schema);
