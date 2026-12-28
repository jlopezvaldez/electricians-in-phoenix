/**
 * Paid placement: the one place prices, tiers and checkout links live.
 *
 * Tier is read from the listing record in src/data/listings.json. `plan` is what
 * /admin and the listing scripts write; the two booleans are the older form:
 *
 *   plan: 'sponsor'          → City Sponsor (big card at the top of its city hub;
 *                              Phoenix sponsors get the homepage)
 *   plan: 'featured'         → Featured (badge + sorted to the top)
 *   sponsored: true          → City Sponsor
 *   featured: true           → Featured (the existing boolean field)
 *   none of the above        → Basic (free)
 */

export const CONTACT_EMAIL = 'holidaysmith524@gmail.com';

// Optional Stripe Payment Links. Set in Netlify → Site settings → Environment.
// Unset → the CTA falls back to a pre-filled email, so nothing is faked.
const env = import.meta.env;
const STRIPE = {
  featured: env.PUBLIC_STRIPE_FEATURED_URL || '',
  sponsor: env.PUBLIC_STRIPE_SPONSOR_URL || '',
};

// Optional, same place. Printed on /advertise exactly as set.
export const ZELLE_HANDLE = env.PUBLIC_ZELLE_HANDLE || '';
export const VENMO_HANDLE = env.PUBLIC_VENMO_HANDLE || '';

export const PLANS = [
  {
    id: 'basic',
    name: 'Basic',
    price: 0,
    tagline: 'Be in the directory.',
    features: [
      'Listing on the Phoenix directory and your city page',
      'Profile page with phone, address, website, and AZ ROC license',
      'Click-to-call button that rings your phone, not ours',
    ],
    cta: 'Add your company free',
    href: '/submit',
  },
  {
    id: 'featured',
    name: 'Featured',
    price: 49,
    tagline: 'Show up first, everywhere you’re listed.',
    features: [
      'Everything in Basic',
      '“Featured” badge on every row you appear in',
      'Sorted above all Basic listings on your city page, service pages, and in search',
      'No competitor listings on your profile page — Basic profiles show “other electricians nearby”',
      'Month to month, cancel by email',
    ],
    cta: 'Get Featured',
    recommended: true,
  },
  {
    id: 'sponsor',
    name: 'City Sponsor',
    price: 149,
    tagline: 'Own the top of one city page.',
    features: [
      'Everything in Featured',
      'Full-width sponsor card at the top of one city hub (Mesa, Scottsdale, Tempe…)',
      'One sponsor per city — no rotation, no sharing',
      'Phoenix sponsor holds the homepage card: $249/mo',
    ],
    cta: 'Check if your city is open',
  },
];

export const PHOENIX_SPONSOR_PRICE = 249;

/** Launch offer on /advertise. Set `spots` to 0 to take it down. */
export const FOUNDING = { spots: 10, freeDays: 60 };

export function foundingHref() {
  const body = [
    'I want a founding Featured spot.', '',
    'Company name:', 'Phone:', 'Website:', 'City:', 'AZ ROC license #:',
  ].join('\n');
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Founding Featured spot — Electricians in Phoenix')}&body=${encodeURIComponent(body)}`;
}
export const FEATURED_PRICE = PLANS.find((p) => p.id === 'featured').price;
export const SPONSOR_PRICE = PLANS.find((p) => p.id === 'sponsor').price;
// Also printed in public/llms.txt — update it when prices change.

/** Where a paid plan's button goes: Stripe if configured, else an email. */
export function checkoutHref(planId) {
  if (STRIPE[planId]) return STRIPE[planId];
  const plan = PLANS.find((p) => p.id === planId);
  const subject = `${plan?.name ?? 'Listing'} plan — Electricians in Phoenix`;
  const body = [
    `I want the ${plan?.name ?? ''} plan.`,
    '',
    'Company name:',
    'Phone:',
    'Website:',
    'City (for City Sponsor):',
    'AZ ROC license #:',
  ].join('\n');
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function isStripe(planId) {
  return Boolean(STRIPE[planId]);
}

const RANK = { sponsor: 2, featured: 1, basic: 0 };

/** 'sponsor' | 'featured' | 'basic' for any listing record. */
export function tierOf(company) {
  const plan = String(company?.plan ?? '').trim().toLowerCase();
  if (plan === 'sponsor' || plan === 'featured') return plan;
  if (company?.sponsored === true) return 'sponsor';
  if (company?.featured === true) return 'featured';
  return 'basic';
}

export function isPaid(company) {
  return tierOf(company) !== 'basic';
}

/**
 * Paid listings first, otherwise keep the incoming (alphabetical) order.
 */
export function sortByTier(items) {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => RANK[tierOf(b.item)] - RANK[tierOf(a.item)] || a.i - b.i)
    .map(({ item }) => item);
}
