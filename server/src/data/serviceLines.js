// Default service lines, numbered sub-services, request-form fields and provider pricing, from the client's Phase 1 Developer Specification (v4).
// These are only the STARTING data: they are copied into MongoDB (by `npm run seed-lines`, or automatically on first start when the table is empty)
// and from then on QCZ Admin edits everything in the dashboard.
// Fields:  type select|text|number|date|datetime ; quantity:true means the answer decides how many leads are charged for per-seat/per-worker lines.
// Pricing: leadPrice = what a provider pays per confirmed lead (kwacha). unit 'seat' or 'worker' multiplies by the quantity requested.

const S = (name, hint, extra = {}) => ({ name, hint, ...extra });

export const DEFAULT_QUICK_TASKS = {
  "artisans": [
    "Repair / fix a fault (leak, wiring, broken item)",
    "New installation / fitting",
    "Routine maintenance / servicing"
  ],
  "domestic": [
    "Daily / once-off house cleaning & laundry",
    "Full-time / live-in maid or nanny",
    "Gardening / yard maintenance"
  ],
  "transport": [
    "Local town drop-off / ride",
    "Moving household goods / furniture (van or truck)",
    "Parcel / document delivery"
  ],
  "property": [
    "House / flat to rent",
    "Student / worker boarding room",
    "Plot / commercial space to rent or buy"
  ],
  "errands": [
    "Grocery / market shopping & delivery",
    "Bill payment / office & bank queueing",
    "School run / personal pick-up"
  ],
  "hire": [
    "Tents, chairs & tables hire",
    "PA sound system & DJ / MC",
    "Catering / event decor & setup"
  ]
};

export const DEFAULT_LINES = [
  {
    key: 'artisans', name: 'Artisans', icon: '🔧', blurb: 'Plumbers, electricians, welders, mechanics and other skilled trades.',
    placeholder: 'e.g. Kitchen tap leaking in Kabulonga, or need a borehole pump technician in Mazabuka...',
    fields: [
      { key: 'urgency', label: 'How urgent is it?', type: 'select', required: true, options: ['Emergency (today)', 'Within 24 hours', 'This week', 'Flexible'] },
      { key: 'preferredDateTime', label: 'Preferred date & time (optional)', type: 'datetime' },
    ],
    leadPrice: 30, walletMin: 60,
    plans: [
      { key: 'a-3', name: 'Rollover Plan K75', price: 75, leads: 3 },
      { key: 'a-10', name: 'Rollover Plan K200', price: 200, leads: 10 },
      { key: 'a-20', name: 'Rollover Plan K300', price: 300, leads: 20 },
    ],
    subServices: [
      S('Plumbing & Leak Repairs', 'taps, toilets, pipes, blocked drains'),
      S('Borehole Drilling & Pump Repairs', 'submersible pumps, flushing, tank stands'),
      S('Geyser Installation & Repairs', 'electric & solar geysers'),
      S('House Wiring & Electrical Repairs', 'sockets, DB boxes, fault finding'),
      S('Solar Power & Inverter Systems', 'panels, batteries, inverters'),
      S('Generator Repairs & Servicing', 'petrol & diesel gensets'),
      S('Welding, Gates & Burglar Bars', 'metal fabrication, sliding gates, fencing'),
      S('Carpentry, Roofing & Locks', 'doors, kitchen units, roof leaks, locksmiths'),
      S('Fridge, Stove & AC Repairs', 'home appliances & air conditioning'),
      S('Bricklaying, Tiling & Painting', 'masonry, plastering, floor/wall tiling'),
      S('Mobile Auto Mechanics', 'home or roadside vehicle repairs'),
      S('Fumigation, DSTV & CCTV', 'pest control, satellite dishes, security cameras'),
    ],
  },
  {
    key: 'domestic', name: 'Domestic Help', icon: '🏠', blurb: 'Maids, nannies, gardeners, caregivers and home cooks.',
    placeholder: 'e.g. Need a trusted live-out maid 3 days a week in Riverside, or an experienced nanny...',
    fields: [
      { key: 'arrangement', label: 'Arrangement', type: 'select', required: true, options: ['Live-In', 'Day / Live-Out', 'Part-Time Days'] },
      { key: 'startDate', label: 'Start date', type: 'date', required: true },
    ],
    leadPrice: 5, walletMin: 20, unit: 'worker',
    plans: [{ key: 'd-12', name: 'Monthly Rollover Plan', price: 50, leads: 12 }],
    subServices: [
      S('Live-In Maids & Housekeepers', 'full-time residential domestic support'),
      S('Day / Live-Out Maids & Cleaners', 'daily or scheduled weekly house cleaning'),
      S('Nannies & Childminders', 'infant, toddler & school-run childcare'),
      S('Gardeners & Yard Caretakers', 'lawn mowing, landscaping, flowerbeds'),
      S('Elderly & Home Caregivers', 'non-medical daily assistance & companionship'),
      S('Home Cooks & Kitchen Helpers', 'meal preparation & family event kitchen help'),
    ],
  },
  {
    key: 'errands', name: 'Errands & Day Work', icon: '🏃', blurb: 'Shopping runs, queuing, parcel drop-offs, loaders and piecework.',
    placeholder: 'e.g. Need 2 workers for full-day yard cleanup, or someone to queue at RTSA / PACRA...',
    fields: [
      { key: 'workers', label: 'Number of workers', type: 'select', required: true, options: ['1', '2', '3–5+'], quantity: true },
      { key: 'duration', label: 'Duration', type: 'select', required: true, options: ['Quick Errand', 'Half Day', 'Full Day'] },
    ],
    leadPrice: 5, walletMin: 20, unit: 'worker',
    plans: [{ key: 'e-12', name: 'Monthly Rollover Plan', price: 50, leads: 12 }],
    subServices: [
      S('Town & Market Shopping Errands', 'grocery runs, spare parts & hardware pickups'),
      S('RTSA, PACRA & ZRA Queuing', 'document drop-offs, licensing & office queues'),
      S('Local Parcel & Document Drop-Offs', 'hand-to-hand town courier runs'),
      S('Truck Loading & Offloading Workers', 'moving, warehouse & shop stock handling'),
      S('Laundry & Ironing Piecework', 'wash-and-iron day help at home'),
      S('House, Yard & Bush Cleanup', 'slashing, rubbish clearing, post-construction sweep'),
      S('Farm & Plot Piecework', 'weeding, planting, harvesting & general farm labour'),
    ],
  },
  {
    key: 'transport', name: 'Transport', icon: '🚐', blurb: 'Intercity vans, pickups, taxis, motorbikes, bicycles and cargo.',
    placeholder: 'e.g. 2 seats Mazabuka to Lusaka with 05:30 Home/Gate pickup, or quick motorbike delivery...',
    fields: [
      { key: 'pickupType', label: 'Pickup type', type: 'select', required: true, options: ['Home / Gate pickup', 'Nearest junction'] },
      { key: 'seats', label: 'Seats / loads', type: 'number', required: true, min: 1, max: 20, quantity: true },
      { key: 'dateTime', label: 'Date & time', type: 'datetime', required: true },
    ],
    leadPrice: 5, walletMin: 25,
    plans: [
      { key: 't-bike', name: 'Bicycle wallet K25', price: 25, leads: 5, scope: ['Bicycle Delivery & Light Parcel Courier'] },
      { key: 't-moto', name: 'Motorbike wallet K30', price: 30, leads: 6, scope: ['Motorbike Taxi (Boda-Boda) & Express Rides'] },
      { key: 't-50', name: 'General wallet K50', price: 50, leads: 10 },
      { key: 't-100', name: 'Wallet K100', price: 100, leads: 24 },
      { key: 't-200', name: 'Wallet K200', price: 200, leads: 52 },
      { key: 't-bike-m', name: 'Bicycle monthly plan', price: 60, leads: 15, scope: ['Bicycle Delivery & Light Parcel Courier'] },
      { key: 't-moto-m', name: 'Motorbike monthly plan', price: 80, leads: 20, scope: ['Motorbike Taxi (Boda-Boda) & Express Rides'] },
    ],
    subServices: [
      S('Intercity 7-Seater Passenger Vans', 'Mazabuka–Lusaka & inter-town routes', { unit: 'seat' }),
      S('Early-Morning Door-to-Door Home/Gate Pickup', 'pre-08:00 departure pickup', { highlight: true }),
      S('Local Town Rides & Airport Transfers', 'point-to-point saloon/taxi rides'),
      S('Motorbike Taxi (Boda-Boda) & Express Rides', 'fast solo town rides & urgent runs'),
      S('Bicycle Delivery & Light Parcel Courier', 'affordable neighbourhood & town drop-offs'),
      S('Local Moving & Household Cargo Vans', 'furniture, appliances & town haulage'),
      S('Out-of-Town & Intercity Cargo Transport', 'bulk goods, farm produce & commercial loads', { leadPrice: 15 }),
    ],
  },
  {
    key: 'property', name: 'House and Apartment', icon: '🏘️', blurb: 'People who handle houses, rooms, shops and plots for rent or sale.',
    placeholder: 'e.g. 2-bedroom house in Mazabuka K1,500–K3,500/mo, or student boarding house bedspace...',
    fields: [
      { key: 'budget', label: 'Monthly budget bracket', type: 'select', options: ['K500–K1,500', 'K1,500–K3,500', 'K3,500–K7,500', 'K7,500–K15,000', 'Over K15,000'] },
    ],
    leadPrice: 50, walletMin: 100,
    plans: [{ key: 'p-m', name: 'Monthly Rollover Plan', price: 250, leads: 5 }],
    subServices: [
      S('Residential Houses for Rent', 'standalone houses, flats & townhouses from K500+/mo'),
      S('Student & Worker Boarding Houses', 'shared/single rooms with editable town Min–Max rates', { boarding: true }),
      S('Commercial & Retail Shop Spaces', 'offices, salons, hardware shops & warehouses'),
      S('Short-Stay Furnished Apartments & Lodges', 'daily/weekly self-catering stays'),
      S('Verified Houses & Plots for Sale', 'direct owner & vetted agent property listings'),
    ],
  },
  {
    key: 'hire', name: 'For Hire & Event Equipment', icon: '🎪', blurb: 'Generators, sound systems, tents, catering gear, toilets and machinery for hire.',
    placeholder: 'e.g. 50-seater tent, 50 chairs & 4 chafing warmers for Saturday function, or 10kVA silent genset...',
    fields: [
      { key: 'equipment', label: 'Equipment needed (list the items)', type: 'text', required: true },
      { key: 'quantity', label: 'Quantity / capacity', type: 'text', required: true },
      { key: 'startDate', label: 'Rental start date', type: 'date', required: true },
      { key: 'duration', label: 'Duration', type: 'text', required: true, placeholder: 'e.g. 1 day, weekend' },
      { key: 'delivery', label: 'Delivery or collection', type: 'select', required: true, options: ['Delivery to me', 'Self-collection'] },
    ],
    leadPrice: 40, walletMin: 80,
    plans: [
      { key: 'h-m', name: 'Monthly Rollover Plan', price: 250, leads: 10 },
      { key: 'h-b2b', name: 'Corporate B2B SLA', price: 5000, leads: 0, online: false },
    ],
    subServices: [
      S('Silent Generators & Power Backup Units', 'portable & heavy-duty KVA gensets'),
      S('PA Sound Systems, Microphones & Event Lighting', 'speakers, mixers, stage lights', { leadPrice: 20, walletMin: 40 }),
      S('Tents, Marquees, Chairs & Folding Tables', 'weddings, kitchen parties & funerals', { leadPrice: 20, walletMin: 40 }),
      S('Catering Dishes, Chafing Warmers & Beverage Urns', 'buffet & event serving gear', { leadPrice: 20, walletMin: 40 }),
      S('Mobile VIP & Standard Portable Toilets', 'outdoor event & construction site units'),
      S('Vehicles, Trucks & Light Machinery for Hire', '4x4s, tippers, compactors & scaffolding'),
    ],
  },
];

export const DEFAULT_TOWNS = [
  { name: 'Lusaka', status: 'active' },
  { name: 'Mazabuka', status: 'active', boardingMin: 300, boardingMax: 800 }, // placeholder rates: edit in Admin
  { name: 'Kitwe', status: 'coming_soon' }, { name: 'Ndola', status: 'coming_soon' }, { name: 'Livingstone', status: 'coming_soon' },
  { name: 'Kabwe', status: 'coming_soon' }, { name: 'Choma', status: 'coming_soon' }, { name: 'Monze', status: 'coming_soon' },
  { name: 'Chipata', status: 'coming_soon' }, { name: 'Solwezi', status: 'coming_soon' }, { name: 'Kasama', status: 'coming_soon' },
  { name: 'Mongu', status: 'coming_soon' }, { name: 'Chingola', status: 'coming_soon' }, { name: 'Mufulira', status: 'coming_soon' },
];
