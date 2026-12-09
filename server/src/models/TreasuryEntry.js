import mongoose from 'mongoose';

// Treasury records: money moved to the operating account (sweep) and bank/MoMo balance checks (reconcile)
const schema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['sweep', 'reconcile'], required: true },
    amount: { type: Number, required: true }, // sweep: kwacha moved out. reconcile: actual bank + MoMo balance counted
    expected: Number, // reconcile: what the ledger said it should be
    note: { type: String, maxlength: 300 },
    by: { id: mongoose.Schema.Types.ObjectId, name: String },
  },
  { timestamps: true }
);
export default mongoose.model('TreasuryEntry', schema);
