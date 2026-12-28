/**
 * Service hubs (/services/<slug>). Which company appears on which hub comes
 * from src/data/company-services.json: a company is listed only if its own
 * website advertises that work. Nothing here is inferred from a name or class.
 *
 * Prices are the ranges in /blog/cost-to-hire-an-electrician-in-phoenix/. A job
 * with no published range says so instead of showing a number.
 *
 * Keep this file free of the listings import: astro.config.mjs reads it.
 */
export const SERVICES = [
  {
    key: 'ev-charger',
    slug: 'ev-charger-installers',
    name: 'EV charger installers',
    work: 'EV charger installation',
    title: 'EV Charger Installers in Phoenix, AZ',
    intro:
      'These Phoenix-area electricians advertise home or business EV charger installation on their own websites. Call two or three with the same facts in hand: your car, where it parks, and a photo of your electrical panel.',
    prices: [
      ['240V EV charger circuit', '$500 – $2,200'],
      ['200A panel upgrade, if the load calculation calls for it', '$1,800 – $4,500'],
    ],
    ask: [
      ['Will you do a load calculation first?', 'It decides whether your panel can carry the charger. A quote for a panel upgrade without one is a guess.'],
      ['Hardwired or a plug-in outlet, and why?', 'Hardwiring suits higher-amp chargers. An outlet makes the charger easier to swap or take with you.'],
      ['What amperage are you quoting?', 'Two quotes only compare if the circuit size matches. The size also sets how fast the car charges.'],
      ['Is the permit included?', 'A new 240V circuit generally needs one. Ask who pulls it and who meets the inspector.'],
    ],
    before: 'Have ready: a photo of the panel with the door open, the distance from panel to parking spot, and the charger model if you already own it.',
    guides: ['ev-charger-installation-phoenix', '200-amp-panel-upgrade-cost-phoenix', 'phoenix-electrical-permit-rules'],
  },
  {
    key: 'panel-upgrade',
    slug: 'electrical-panel-upgrade',
    name: 'Electrical panel upgrade electricians',
    work: 'panel upgrades and replacement',
    title: 'Electrical Panel Upgrade & Replacement Electricians in Phoenix',
    intro:
      'These companies advertise panel upgrades, replacements, or service changes. The word “upgrade” covers two different jobs, a new panel or a whole new service, so make sure every quote is for the same one.',
    prices: [
      ['Replace or upgrade the main panel to 200A', '$1,800 – $4,500'],
      ['Upgrade the service (mast, meter, panel)', '$2,500 – $6,500'],
    ],
    ask: [
      ['Is this a panel swap or a service upgrade?', 'A service upgrade also changes the mast, meter base, and service wires. That’s the main reason two quotes differ by thousands.'],
      ['Who arranges the APS or SRP shutoff?', 'The utility usually has to disconnect power. Ask how long you’ll be without it, especially in summer.'],
      ['Which panel brand, and how many spaces?', 'Spare breaker spaces now are cheaper than a subpanel later.'],
      ['Is surge protection included?', 'Phoenix’s current code requires it when a home’s service equipment is replaced.'],
    ],
    before: 'Have ready: the brand on the panel door, the number on the main breaker (100, 125, 200), and what you plan to add, such as an EV charger or a pool.',
    guides: ['200-amp-panel-upgrade-cost-phoenix', 'federal-pacific-zinsco-panel-replacement-phoenix', 'subpanel-installation-cost-phoenix'],
  },
  {
    key: 'troubleshooting',
    slug: 'electrical-repair',
    name: 'Electrical repair and troubleshooting',
    work: 'electrical repair and troubleshooting',
    title: 'Electrical Repair & Troubleshooting in Phoenix, AZ',
    intro:
      'Dead outlets, flickering lights, a breaker that won’t hold: these companies advertise finding and fixing faults, not just new installations. With repair work you’re paying for diagnosis, so how a company charges for the first hour matters most.',
    prices: [
      ['Service call', '$75 – $150'],
      ['Hourly rate', '$90 – $150 an hour'],
      ['Replace a switch, outlet, or dimmer', '$120 – $250'],
    ],
    ask: [
      ['Does the service call count toward the repair?', 'Some companies credit it and some don’t. Ask before the visit.'],
      ['Do you charge hourly or a flat rate to diagnose?', 'An intermittent fault can take hours to trace. Ask for a point where they stop and check with you.'],
      ['What will you test first?', 'A good answer names something specific, such as the breaker, the first dead outlet, or a loose neutral.'],
    ],
    before: 'Have ready: which outlets or lights are affected, when it started, what was running, and whether a breaker or GFCI has tripped. If you smell burning or see scorch marks, treat it as an emergency instead.',
    guides: ['ac-breaker-keeps-tripping-phoenix-summer', 'cost-to-hire-an-electrician-in-phoenix', 'home-electrical-inspection-phoenix'],
  },
  {
    key: 'commercial',
    slug: 'commercial-electricians',
    name: 'Commercial electricians',
    work: 'commercial electrical work',
    title: 'Commercial Electricians in Phoenix, AZ',
    intro:
      'For offices, shops, restaurants, warehouses, and managed properties. These companies advertise commercial work, from tenant improvements to parking lot lighting. Some do nothing else, and others also work on homes.',
    prices: [],
    ask: [
      ['What is your commercial license number?', 'Commercial electrical work falls under C-11 or CR-11. Many contractors hold a separate R-11 for homes, and that may be the only one we have on file. Look up the commercial number yourself.'],
      ['Have you done this type of space in this city?', 'A restaurant hood circuit, a medical suite, and a warehouse are different jobs with different inspectors.'],
      ['Can you work after hours?', 'Ask how shutdowns are scheduled and what the after-hours rate is.'],
      ['Can you send a certificate of insurance?', 'Landlords and property managers usually need one that names them before work starts.'],
    ],
    before: 'Have ready: the address and suite, your landlord’s contractor requirements, any drawings, and the date you need to open or reopen.',
    c11: true,
    guides: ['how-to-check-an-az-roc-license', 'phoenix-electrical-permit-rules'],
  },
  {
    key: 'generator',
    slug: 'generator-installers',
    name: 'Generator installers',
    work: 'generator or transfer switch work',
    title: 'Generator Installers in Phoenix: Standby & Transfer Switches',
    intro:
      'These companies advertise generator or transfer switch work. Not all of them do both homes and businesses, and some service generators without selling them, so start by saying which you need.',
    prices: [],
    ask: [
      ['Will it run my air conditioning?', 'A/C decides the size of everything else. Ask to see the load calculation behind the generator they recommend.'],
      ['Automatic or manual transfer?', 'A standby unit with an automatic switch starts by itself. A portable with an interlock costs less, but you have to be home.'],
      ['Who handles the gas line?', 'Standby units run on natural gas or propane, and that part may need a different licensed trade.'],
      ['Who services it, and how often?', 'Ask whether they stock parts for the brand and what yearly maintenance costs.'],
    ],
    before: 'Have ready: the list of things that must stay on, your panel size, and whether the property has natural gas.',
    guides: ['standby-generator-transfer-switch-phoenix', '200-amp-panel-upgrade-cost-phoenix'],
  },
  {
    key: 'pool-spa',
    slug: 'pool-spa-electricians',
    name: 'Pool and hot tub electricians',
    work: 'pool, spa, or hot tub wiring',
    title: 'Pool & Hot Tub Electricians in Phoenix, AZ',
    intro:
      'Water and electricity need someone who does this often. These companies advertise pool, spa, or hot tub wiring: dedicated circuits, equipment hookups, and lighting.',
    prices: [],
    ask: [
      ['Does the quote include bonding?', 'Bonding ties the metal parts around the water together so they sit at the same voltage. It’s a safety requirement, not an extra.'],
      ['Where will the disconnect go?', 'A hot tub needs a shutoff in sight of the water, and not right beside it. The location affects the cost.'],
      ['Does my panel have room?', 'Many hot tubs need their own 240V circuit. Check this before the tub is delivered.'],
      ['Who pulls the permit?', 'New pools, spas, and 240V circuits generally need one.'],
    ],
    before: 'Have ready: the electrical page of the tub or pump manual, the distance from the panel, and a photo of the panel.',
    guides: ['pool-hot-tub-electrical-phoenix', 'subpanel-installation-cost-phoenix', 'phoenix-electrical-permit-rules'],
  },
  {
    key: 'rewiring',
    slug: 'house-rewiring',
    name: 'House rewiring electricians',
    work: 'rewiring',
    title: 'House Rewiring Electricians in Phoenix, AZ',
    intro:
      'For older homes with aluminum branch wiring, ungrounded outlets, or decades of additions. These companies advertise rewiring. It’s the most disruptive electrical job a house can have, so compare the plan as closely as the price.',
    prices: [['Whole-home rewire', '$8,000 – $25,000+']],
    ask: [
      ['Do I need a full rewire?', 'Sometimes a few circuits, or approved repairs at aluminum connections, solve the problem. Ask what they found that rules those out.'],
      ['Who patches the walls?', 'Drywall and paint are often left out of the quote. Get it in writing either way.'],
      ['Can we live in the house during the work?', 'Ask which rooms lose power and for how long. In a Phoenix summer, ask about the A/C circuit in particular.'],
      ['Is the panel part of this?', 'Old wiring and an old panel often go together, and doing both under one permit can save a visit.'],
    ],
    before: 'Have ready: the year the house was built, any inspection report, and a photo of the panel and one open outlet box if someone qualified has already opened it.',
    guides: ['home-electrical-inspection-phoenix', 'federal-pacific-zinsco-panel-replacement-phoenix', 'cost-to-hire-an-electrician-in-phoenix'],
  },
  {
    key: 'ceiling-fan',
    slug: 'ceiling-fan-installation',
    name: 'Ceiling fan installers',
    work: 'ceiling fan installation',
    title: 'Ceiling Fan Installation Electricians in Phoenix, AZ',
    intro:
      'These electricians advertise ceiling fan installation. Swapping a fan is a small job. Putting one where there was only a light, or nothing at all, can mean a new support box and new wiring.',
    prices: [
      ['Install or replace a ceiling fan', '$150 – $450'],
      ['Add a new outlet or dedicated circuit', '$250 – $900'],
    ],
    ask: [
      ['Is the ceiling box rated for a fan?', 'A box that only held a light may not be. The fan’s weight and movement need a fan-rated box fixed to the framing.'],
      ['Is there a price for several at once?', 'Most of the cost is the visit, so three fans in one trip usually cost less each.'],
      ['Do you charge more for high ceilings?', 'Vaulted rooms can need a longer downrod and a taller ladder. Mention it on the phone.'],
      ['Can the fan and light have separate switches?', 'That depends on the wiring already in the ceiling. Some fans solve it with a remote.'],
    ],
    before: 'Have ready: the ceiling height, whether there’s a light or fan there now, and whether you’re supplying the fan. For a patio, buy one rated for damp or wet locations.',
    guides: ['cost-to-hire-an-electrician-in-phoenix', 'how-to-lower-electricity-bill-in-phoenix'],
  },
  {
    key: 'landscape-lighting',
    slug: 'outdoor-lighting',
    name: 'Outdoor and landscape lighting electricians',
    work: 'outdoor or landscape lighting',
    title: 'Outdoor & Landscape Lighting Electricians in Phoenix',
    intro:
      'These companies advertise outdoor, patio, or landscape lighting. Path and garden lights usually run on low voltage from a transformer, while security and patio lights are often on full household power. That difference sets the cost and who should do the work.',
    prices: [
      ['Service call', '$75 – $150'],
      ['Add a new outlet or dedicated circuit', '$250 – $900'],
    ],
    ask: [
      ['Low voltage or 120V?', 'Low-voltage runs are simpler to bury and change later. A 120V run needs deeper trenching or conduit.'],
      ['How will the fixtures cope with full sun?', 'Cheap plastic goes brittle here. Ask about metal housings and whether the LEDs can be replaced.'],
      ['Where does the transformer go?', 'It needs an outdoor outlet with GFCI protection, ideally shaded.'],
      ['Does my city or HOA limit outdoor light?', 'Some Valley communities restrict brightness or require shielded fixtures. Check before you buy.'],
    ],
    before: 'Have ready: a rough sketch of the yard, where the nearest outdoor outlet is, and your HOA’s lighting rules.',
    guides: ['cost-to-hire-an-electrician-in-phoenix', 'pool-hot-tub-electrical-phoenix'],
  },
];

const BY_SLUG = new Map(SERVICES.map((s) => [s.slug, s]));
const BY_KEY = new Map(SERVICES.map((s) => [s.key, s]));

export const getService = (slug) => BY_SLUG.get(String(slug ?? '')) ?? null;
export const getServiceByKey = (key) => BY_KEY.get(key) ?? null;

/** Services with their own page elsewhere, or none. Used on profiles. */
export const OTHER_SERVICES = {
  emergency: { label: 'emergency or 24/7 service', href: '/emergency-electrician-phoenix' },
  'surge-protection': { label: 'surge protection', href: '/blog/whole-house-surge-protector-phoenix/' },
};

/** Which kind of company to suggest under each guide. Others get residential. */
export const GUIDE_SERVICE = {
  '200-amp-panel-upgrade-cost-phoenix': 'panel-upgrade',
  'ac-breaker-keeps-tripping-phoenix-summer': 'troubleshooting',
  'ev-charger-installation-phoenix': 'ev-charger',
  'federal-pacific-zinsco-panel-replacement-phoenix': 'panel-upgrade',
  'home-electrical-inspection-phoenix': 'troubleshooting',
  'pool-hot-tub-electrical-phoenix': 'pool-spa',
  'standby-generator-transfer-switch-phoenix': 'generator',
  'subpanel-installation-cost-phoenix': 'panel-upgrade',
  'whole-house-surge-protector-phoenix': 'surge-protection',
};

export const servicePaths = ['/services', ...SERVICES.map((s) => `/services/${s.slug}`)];
