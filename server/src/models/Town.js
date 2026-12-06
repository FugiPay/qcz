import mongoose from 'mongoose';
import { TOWN_STATUSES } from '../meta.js';

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    status: { type: String, enum: TOWN_STATUSES, default: 'coming_soon' }, // active or coming soon
    boardingMin: { type: Number, min: 0 }, // student/worker boarding house rates for this town (kwacha per month)
    boardingMax: { type: Number, min: 0 },
    hidden: { type: Boolean, default: false }, // hidden towns do not appear anywhere public
    areas: [{ type: String, trim: true, maxlength: 60 }], // neighbourhoods / compounds used as suggestions in the forms
  },
  { timestamps: true }
);

export default mongoose.model('Town', schema);
