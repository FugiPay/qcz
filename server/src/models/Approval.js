import mongoose from 'mongoose';

// Two-person rule: sensitive money actions are requested by one senior staff member and approved by a different one.
const person = { id: mongoose.Schema.Types.ObjectId, name: String };
const schema = new mongoose.Schema(
  {
    type: { type: String, enum: ['wallet_adjust', 'cash_refund', 'sweep'], required: true },
    summary: { type: String, required: true, maxlength: 300 },
    reason: { type: String, required: true, maxlength: 300 },
    payload: mongoose.Schema.Types.Mixed,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    requestedBy: person,
    decidedBy: person,
    decidedAt: Date,
    decisionNote: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);
export default mongoose.model('Approval', schema);
