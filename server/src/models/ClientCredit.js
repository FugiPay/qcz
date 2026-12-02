import mongoose from 'mongoose';

// K5 booking fee credit kept for a client (by phone) when QCZ could not match their request.
const schema = new mongoose.Schema({ phone: { type: String, required: true, unique: true }, balance: { type: Number, default: 0, min: 0 } }, { timestamps: true });

export default mongoose.model('ClientCredit', schema);
