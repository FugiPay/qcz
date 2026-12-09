import mongoose from 'mongoose';
import { STATUSES } from '../meta.js';

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    category: { type: String }, // service line key
    city: { type: String, index: true }, // town
    area: { type: String, required: true, trim: true, maxlength: 100 },
    landmark: { type: String, trim: true, maxlength: 200 },
    service: { type: String, required: true, trim: true }, // sub-service name
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    details: { type: mongoose.Schema.Types.Mixed }, // the line's extra form fields, keyed by field key
    quantity: { type: Number, default: 1, min: 1 }, // seats / workers, decides how many leads are charged
    when: { type: String, trim: true }, // legacy
    budget: { type: String, trim: true }, // legacy
    status: { type: String, enum: STATUSES, default: 'new' },
    requestedProvider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider' },
    matchedProvider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider' },
    matchedAt: Date,
    leadCharge: { amount: Number, leads: Number }, // what the provider was charged on matching (refunded if unmatched)
    bookingFee: { type: Number, default: 0 },
    bookingStatus: { type: String, enum: ['pending', 'paid', 'credit', 'unpaid', 'waived', 'refunded'], default: 'pending' },
    payMethod: { type: String, enum: ['online', 'ussd'], default: 'online' }, // ussd = client pays by mobile-money transfer and staff confirm it
    quickTasks: [String], // what the client ticked on the form
    completedAt: Date,
    creditIssued: { type: Boolean, default: false },
    unmatchedReason: String,
    submittedAt: Date, // when the booking fee was paid; the 20-minute clock starts here
    rateToken: { type: String, index: true, sparse: true, select: false }, // private link the client uses to rate the job
    rating: { stars: { type: Number, min: 1, max: 5 }, tags: [String], comment: { type: String, maxlength: 500 }, at: Date, followedUp: Boolean },
    slaAlertSent: { type: Boolean, default: false },
    // legacy (K100 model)
    connectionFee: { type: Number, default: 0 },
    feeStatus: { type: String, enum: ['none', 'due', 'paid'], default: 'none' },
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.model('Request', schema);
