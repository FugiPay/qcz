import mongoose from 'mongoose';

// NRC numbers of providers permanently delisted under the 3-Strike policy. They cannot sign up again.
const schema = new mongoose.Schema({ nrc: { type: String, unique: true, index: true }, name: String, reason: String }, { timestamps: true });
export default mongoose.model('BannedNrc', schema);
