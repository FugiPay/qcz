import mongoose from 'mongoose';

const sub = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    hint: { type: String, trim: true, maxlength: 200 },
    guide: { type: String, trim: true, maxlength: 160 }, // customer price guide shown to clients, e.g. "Typically K150 to K400, agreed with the provider"
    unit: { type: String, enum: ['lead', 'seat', 'worker'] }, // inherits the line's unit when empty
    leadPrice: { type: Number, min: 0 }, // overrides the line's price
    walletMin: { type: Number, min: 0 },
    highlight: Boolean, // e.g. early-morning pickup
    boarding: Boolean, // shows the town's boarding-house Min-Max rates
    active: { type: Boolean, default: true },
  },
  { _id: true }
);

const field = new mongoose.Schema(
  {
    key: { type: String, required: true }, label: { type: String, required: true },
    type: { type: String, enum: ['select', 'text', 'number', 'date', 'datetime'], default: 'text' },
    options: [String], required: Boolean, quantity: Boolean, min: Number, max: Number, placeholder: String,
  },
  { _id: false }
);

const plan = new mongoose.Schema(
  {
    key: { type: String, required: true }, name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 }, leads: { type: Number, default: 0, min: 0 },
    scope: [String], // sub-service names this pack is for (empty = all in the line)
    online: { type: Boolean, default: true }, // false = arranged with QCZ staff (e.g. corporate SLA)
  },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true }, // stored on providers and requests as `category`
    name: { type: String, required: true, trim: true, maxlength: 80 },
    icon: { type: String, default: '🛠️' },
    blurb: { type: String, maxlength: 300 },
    placeholder: { type: String, maxlength: 300 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    unit: { type: String, enum: ['lead', 'seat', 'worker'], default: 'lead' },
    leadPrice: { type: Number, default: 0, min: 0 }, // paid by the provider per confirmed lead (kwacha)
    walletMin: { type: Number, default: 0, min: 0 }, // smallest wallet top-up
    quickTasks: [{ type: String, trim: true, maxlength: 90 }], // the quick-select checkboxes on the request form ('Other' is always added)
    plans: [plan],
    fields: [field],
    subServices: [sub],
  },
  { timestamps: true }
);

export default mongoose.model('ServiceLine', schema);
