import mongoose from 'mongoose';

// Public Q&A / Help Center items. Answers are lines of text; "• " starts a bullet. Tokens like {{bookingFee}} and {{coverage}} are filled in live on the website.
const schema = new mongoose.Schema(
  {
    tab: { type: String, enum: ['clients', 'providers', 'hours'], required: true },
    q: { type: String, required: true, trim: true, maxlength: 200 },
    a: { type: String, required: true, maxlength: 3000 },
    order: { type: Number, default: 0 },
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export default mongoose.model('FaqItem', schema);
