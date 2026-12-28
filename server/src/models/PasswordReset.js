import mongoose from 'mongoose';

// One-time password reset link. Only a hash of the token is stored; it expires and works once.
const schema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 86400 } },
    usedAt: Date,
    createdBy: String,
  },
  { timestamps: true }
);
export default mongoose.model('PasswordReset', schema);
