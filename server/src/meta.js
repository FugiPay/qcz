// Directory categories. A "service" is the specific thing a person offers within a category.
export const CATEGORIES = [
  {
    id: 'artisans', name: 'Artisans', icon: '🛠️',
    blurb: 'Plumbers, electricians, carpenters, welders, painters and more',
    services: ['Plumbing & Pipefitting', 'Electrical and Wiring', 'Appliance / Fridge / AC', 'Carpentry & Joining', 'Welding & Fabrication', 'Solar & Backup Power', 'Painting & Tiling', 'General Handyman'],
  },
  {
    id: 'domestic', name: 'Domestic help', icon: '🏠',
    blurb: 'Maids, garden boys, nannies, cleaners',
    services: ['Maid / House help', 'Garden boy / Gardener', 'Nanny / Childminder', 'Cleaner', 'Laundry & Ironing'],
  },
  {
    id: 'errands', name: 'Errands', icon: '🏃',
    blurb: 'People who run errands, deliver and queue for you',
    services: ['Errand runner', 'Delivery / Courier', 'Shopping & queueing'],
  },
  {
    id: 'transport', name: 'Transport', icon: '🚗',
    blurb: 'Trips between Mazabuka and Lusaka, and hire',
    services: ['Mazabuka → Lusaka', 'Lusaka → Mazabuka', 'Other trips / Hire'],
  },
  {
    id: 'property', name: 'Houses & apartments', icon: '🔑',
    blurb: 'People who handle houses for rent or sale, and apartments',
    services: ['Houses for rent', 'Houses for sale', 'Apartments'],
  },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
export const SERVICES_BY_CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.services]));
export const ALL_SERVICES = CATEGORIES.flatMap((c) => c.services);
export const categoryOf = (service) => CATEGORIES.find((c) => c.services.includes(service))?.id;

export const WHEN = ['Today - Urgent', 'Today - Anytime', 'Tomorrow', 'This week', 'Not urgent'];
export const BUDGETS = ['Under K200', 'K200 - K500', 'K500 - K2,000', 'K2,000 - K10,000', 'Over K10,000'];
export const STATUSES = ['new', 'contacted', 'matched', 'closed'];
export const PROVIDER_STATUSES = ['pending', 'verified', 'rejected'];

// Revenue model
//  - Clients pay a once-off connection fee, only when QCZ connects them to an ACTIVE provider (no match, no charge).
//  - Providers pay a monthly subscription for a tier. Tiers decide badge and placement in Browse, and who gets first pick on new leads.
// NOTE: the prices below are PLACEHOLDERS. Change `monthly` (in kwacha) to your real prices, then redeploy.
export const BILLING = { currency: 'K', currencyCode: 'ZMW', connectionFee: 100 };

export const TIERS = [
  { id: 'basic', name: 'Basic', rank: 1, monthly: 100, perks: ['Verified listing in the directory', 'Receive confirmed client leads'] },
  { id: 'standard', name: 'Standard', rank: 2, monthly: 250, perks: ['Everything in Basic', 'Higher placement in Browse', 'Standard badge on your listing'] },
  { id: 'premium', name: 'Premium', rank: 3, monthly: 500, perks: ['Everything in Standard', 'Top placement in Browse', 'Premium badge on your listing', 'First pick on new leads in your category'] },
];
export const TIER_IDS = TIERS.map((t) => t.id);
export const tierRank = (id) => TIERS.find((t) => t.id === id)?.rank || 0;
export const SUBSCRIPTION_MONTHS = [1, 3, 6, 12];

// Cities the platform serves. Add or remove names here and redeploy. Area/neighbourhood stays free text.
export const CITIES = ['Lusaka', 'Mazabuka', 'Kitwe', 'Ndola', 'Livingstone', 'Kabwe', 'Choma', 'Monze', 'Chipata', 'Solwezi', 'Kasama', 'Mongu', 'Chingola', 'Mufulira', 'Other'];
// Best-effort guess of a city from free text such as "Kaonga, Mazabuka" (used by seed and the migration script)
export const cityOfText = (t = '') => CITIES.find((c) => c !== 'Other' && new RegExp(`\\b${c}\\b`, 'i').test(t));
