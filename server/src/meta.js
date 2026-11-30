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
//  - Providers pay a subscription (plan + months). Prices are recorded per payment, so set them however you like.
export const BILLING = { currency: 'K', connectionFee: 100 };
export const PLANS = ['Band 1', 'Band 2', 'Band 3', 'Band 4', 'Band 5'];
