import mongoose from 'mongoose';

// Who did what, and when. Written for every important staff action.
const schema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    staffName: String,
    role: String,
    action: { type: String, required: true, index: true },
    target: String, // human readable: client or provider name
    detail: { type: String, maxlength: 500 },
  },
  { timestamps: { createdAt: 'at', updatedAt: false } }
);

export default mongoose.model('AuditLog', schema);
