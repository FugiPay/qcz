import mongoose from 'mongoose';

// QCZ team logins. superadmin = owner level (manages every login), admin = full access, manager = Operations Manager, dispatcher = Staff / Dispatcher.
export const STAFF_ROLES = ['superadmin', 'admin', 'manager', 'dispatcher'];

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    role: { type: String, enum: STAFF_ROLES, required: true },
    active: { type: Boolean, default: true },
    hash: { type: String, select: false },
    salt: { type: String, select: false },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('Staff', schema);
