/**
 * City hubs for the directory. One page per municipality with enough listings
 * to be genuinely useful — Phoenix itself is the homepage, so it's not here.
 *
 * Each entry carries city-specific detail (ZIPs, districts, an intro written
 * for that city) so the pages aren't the same template with the name swapped.
 */
export const CITIES = [
  {
    slug: 'scottsdale',
    name: 'Scottsdale',
    intro:
      'Scottsdale runs from the bars and galleries of Old Town up to the hillside lots of North Scottsdale and DC Ranch, and the electrical work follows that split — panel swaps and rewires in the older central neighborhoods, whole-home automation and pool equipment in the newer ones. Companies based here come first, then others that name Scottsdale as a service area.',
    districts: ['Old Town', 'McCormick Ranch', 'North Scottsdale', 'DC Ranch', 'Gainey Ranch'],
    zips: ['85251', '85254', '85257', '85260', '85266'],
    nearby: ['tempe', 'mesa'],
  },
  {
    slug: 'mesa',
    name: 'Mesa',
    intro:
      "Mesa is the third-largest city in Arizona, and its housing stock ranges from mid-century blocks near downtown to new builds out in Eastmark. That means a lot of service-panel upgrades on 1960s and 1970s homes, plus EV chargers and solar tie-ins on the east side. Companies based here come first, then others that name Mesa as a service area.",
    districts: ['Downtown Mesa', 'Dobson Ranch', 'Las Sendas', 'Eastmark', 'Red Mountain'],
    zips: ['85201', '85203', '85205', '85207', '85210'],
    nearby: ['tempe', 'gilbert', 'chandler'],
  },
  {
    slug: 'tempe',
    name: 'Tempe',
    intro:
      'Tempe is compact, dense, and full of rentals around ASU, so the common jobs are landlord-driven — panel labeling, GFCI and AFCI updates, ceiling fans, failed outlets — alongside remodels in the older South Tempe neighborhoods. Companies based here come first, then others that name Tempe as a service area.',
    districts: ['Downtown Tempe', 'Mill Avenue', 'South Tempe', 'Warner Ranch', 'The Lakes'],
    zips: ['85281', '85282', '85283', '85284'],
    nearby: ['mesa', 'chandler', 'scottsdale'],
  },
  {
    slug: 'chandler',
    name: 'Chandler',
    intro:
      'Chandler grew fast around the tech corridor, so most of its homes are newer and the work skews toward additions, detached casitas, EV chargers, and generator hookups rather than full rewires. Sun Lakes adds a steady stream of smaller service calls. Companies based here come first, then others that name Chandler as a service area.',
    districts: ['Downtown Chandler', 'Ocotillo', 'Fulton Ranch', 'Sun Lakes'],
    zips: ['85224', '85225', '85226', '85248', '85286'],
    nearby: ['gilbert', 'tempe', 'mesa'],
  },
  {
    slug: 'gilbert',
    name: 'Gilbert',
    intro:
      'Gilbert went from farm town to one of the fastest-growing suburbs in the country, and the wiring reflects it: mostly post-2000 construction where the calls are about EV chargers, pool and spa circuits, sub-panels for shops and RV gates, and smart-home retrofits. The Heritage District is the older exception. Companies based here come first, then others that name Gilbert as a service area.',
    districts: ['Heritage District', 'Val Vista Lakes', 'Power Ranch', 'Agritopia', 'Seville'],
    zips: ['85233', '85234', '85295', '85296', '85297'],
    gov: 'Town of Gilbert',
    nearby: ['chandler', 'mesa', 'queen-creek'],
  },
  {
    slug: 'glendale',
    name: 'Glendale',
    intro:
      'Glendale spans historic bungalows around Murphy Park and the newer master-planned areas near Arrowhead and Westgate. Expect aluminum-wiring remediation and panel replacements on the older west-side homes, and standard service and remodel work further north. Companies based here come first, then others that name Glendale as a service area.',
    districts: ['Historic Downtown Glendale', 'Arrowhead Ranch', 'Westgate', 'Sahuaro Ranch'],
    zips: ['85301', '85302', '85306', '85308', '85310'],
    nearby: ['peoria', 'surprise', 'goodyear'],
  },
  {
    slug: 'peoria',
    name: 'Peoria',
    intro:
      'Peoria stretches a long way north, from the older grid near Old Town up into Vistancia. Newer neighborhoods drive most of the demand — pool equipment, EV charging, landscape and low-voltage lighting, generator transfer switches — with panel work concentrated in the south. Companies based here come first, then others that name Peoria as a service area.',
    districts: ['Old Town Peoria', 'Vistancia', 'Fletcher Heights', 'Lake Pleasant'],
    zips: ['85345', '85381', '85382', '85383'],
    nearby: ['glendale', 'surprise'],
  },
  {
    slug: 'surprise',
    name: 'Surprise',
    intro:
      'Few electrical companies are based in Surprise, but plenty drive there. This page puts both together: companies with a Surprise address, then companies elsewhere in the Valley that name Surprise as a service area on their own website. Ask about a trip charge when you call.',
    districts: ['Marley Park', 'Surprise Farms', 'Sun City Grand', 'Original Town Site'],
    zips: ['85374', '85379', '85387', '85388'],
    nearby: ['peoria', 'glendale', 'goodyear'],
    utility: 'Most Surprise homes get power from APS. Check your bill, because panel and service work is scheduled with whichever utility it names.',
    permit: {
      text: 'Surprise takes building permit applications online through its Community Development Department, 623-222-3000.',
      href: 'https://www.surpriseaz.gov/303/Building-Permits',
    },
  },
  {
    slug: 'goodyear',
    name: 'Goodyear',
    intro:
      'Goodyear stretches from Palm Valley and PebbleCreek near I-10 down to Estrella, south of the Gila River. That’s a long drive for a company based in the East Valley. The electricians here name Goodyear as a service area on their own website. If you’re in Estrella, say so when you call.',
    districts: ['Palm Valley', 'PebbleCreek', 'Estrella', 'Historic Goodyear'],
    zips: ['85338', '85395'],
    nearby: ['buckeye', 'glendale', 'surprise'],
    utility: 'Most Goodyear homes get power from APS. Check your bill, because panel and service work is scheduled with whichever utility it names.',
  },
  {
    slug: 'buckeye',
    name: 'Buckeye',
    intro:
      'Buckeye covers a huge area, from the older town center to Verrado and out to Tartesso, so travel time is the first thing to settle. These companies are based in Buckeye or name it as a service area on their own website. Give your cross streets when you call and ask if the trip costs extra.',
    districts: ['Verrado', 'Sundance', 'Tartesso', 'Downtown Buckeye'],
    zips: ['85326', '85396'],
    nearby: ['goodyear', 'surprise'],
    utility: 'Most Buckeye homes get power from APS. Check your bill, because panel and service work is scheduled with whichever utility it names.',
  },
  {
    slug: 'queen-creek',
    name: 'Queen Creek',
    gov: 'Town of Queen Creek',
    intro:
      'Queen Creek mixes new subdivisions with acre lots that have barns, wells, and workshops, and those need very different electricians. These companies are based in Queen Creek or name it as a service area on their own website. For a detached building or a well pump, ask if they’ve done one recently.',
    districts: ['Hastings Farms', 'Cortina', 'Sossaman Estates', 'The Pecans'],
    zips: ['85142'],
    nearby: ['gilbert', 'chandler', 'mesa'],
    county: 'mostly in Maricopa County, with a part in Pinal County',
    utility: 'Most Queen Creek homes get power from SRP. Check your bill, because panel and service work is scheduled with whichever utility it names.',
  },
];

const BY_SLUG = new Map(CITIES.map((c) => [c.slug, c]));

export function getCity(slug) {
  return BY_SLUG.get(String(slug ?? '').toLowerCase()) ?? null;
}

/** Absolute-from-root paths for the sitemap. */
export const cityPaths = CITIES.map((c) => `/electricians/${c.slug}`);
