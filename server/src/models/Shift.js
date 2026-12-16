import mongoose from 'mongoose';

// One staff sign-in. Shows who was working when (login and logout times) in the Activity log.
const schema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', index: true },
    name: { type: String, required: true },
    role: String,
    loginAt: { type: Date, default: Date.now, index: true },
    logoutAt: Date,
    endedBy: { type: String, enum: ['logout', 'expired', ''], default: '' },
  },
  { timestamps: false }
);
export default mongoose.model('Shift', schema);
