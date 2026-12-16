import mongoose from 'mongoose';

// Ledger: money received by QCZ and every change to a provider's wallet.
const schema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['booking', 'topup', 'plan', 'lead', 'refund', 'adjustment', 'forfeit', 'credit_issued', 'credit_used', 'cash_refund'], required: true },
    amount: { type: Number, default: 0 }, // cash in kwacha (bookings, top-ups, plan purchases) or the value of the lead charge
    walletDelta: { type: Number, default: 0 }, // change to the provider's wallet balance
    leadsDelta: { type: Number, default: 0 }, // change to the provider's bundle leads
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider' },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request' },
    plan: String,
    txRef: { type: String, index: true },
    method: { type: String, enum: ['manual', 'flutterwave', 'ussd'], default: 'manual' },
    gatewayFee: { type: Number, default: 0 }, // Flutterwave charge on this payment (online payments only)
    feePaidBy: { type: String, enum: ['client', 'qcz', ''], default: '' },
    note: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', schema);
