import mongoose from 'mongoose';

// Small key/value settings edited in the dashboard (homepage banner).
const schema = new mongoose.Schema({ key: { type: String, unique: true }, value: mongoose.Schema.Types.Mixed }, { timestamps: true });
export default mongoose.model('Setting', schema);
