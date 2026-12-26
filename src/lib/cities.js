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
      'Scottsdale runs from the bars and galleries of Old Town up to the hillside lots of North Scottsdale and DC Ranch, and the electrical work follows that split — panel swaps and rewires in the older central neighborhoods, whole-home automation and pool equipment in the newer ones. Every company below has a Scottsdale address; many Phoenix-based electricians cover the city too.',
    districts: ['Old Town', 'McCormick Ranch', 'North Scottsdale', 'DC Ranch', 'Gainey Ranch'],
    zips: ['85251', '85254', '85257', '85260', '85266'],
    nearby: ['tempe', 'mesa'],
  },
  {
    slug: 'mesa',
    name: 'Mesa',
    intro:
      "Mesa is the third-largest city in Arizona, and its housing stock ranges from mid-century blocks near downtown to new builds out in Eastmark. That means a lot of service-panel upgrades on 1960s and 1970s homes, plus EV chargers and solar tie-ins on the east side. These are electricians with a Mesa address.",
    districts: ['Downtown Mesa', 'Dobson Ranch', 'Las Sendas', 'Eastmark', 'Red Mountain'],
    zips: ['85201', '85203', '85205', '85207', '85210'],
    nearby: ['tempe', 'gilbert', 'chandler'],
  },
  {
    slug: 'tempe',
    name: 'Tempe',
    intro:
      'Tempe is compact, dense, and full of rentals around ASU, so the common jobs are landlord-driven — panel labeling, GFCI and AFCI updates, ceiling fans, failed outlets — alongside remodels in the older South Tempe neighborhoods. The electricians below are based in Tempe.',
    districts: ['Downtown Tempe', 'Mill Avenue', 'South Tempe', 'Warner Ranch', 'The Lakes'],
    zips: ['85281', '85282', '85283', '85284'],
    nearby: ['mesa', 'chandler', 'scottsdale'],
  },
  {
    slug: 'chandler',
    name: 'Chandler',
    intro:
      'Chandler grew fast around the tech corridor, so most of its homes are newer and the work skews toward additions, detached casitas, EV chargers, and generator hookups rather than full rewires. Sun Lakes adds a steady stream of smaller service calls. Every listing here has a Chandler address.',
    districts: ['Downtown Chandler', 'Ocotillo', 'Fulton Ranch', 'Sun Lakes'],
    zips: ['85224', '85225', '85226', '85248', '85286'],
    nearby: ['gilbert', 'tempe', 'mesa'],
  },
  {
    slug: 'gilbert',
    name: 'Gilbert',
    intro:
      'Gilbert went from farm town to one of the fastest-growing suburbs in the country, and the wiring reflects it: mostly post-2000 construction where the calls are about EV chargers, pool and spa circuits, sub-panels for shops and RV gates, and smart-home retrofits. The Heritage District is the older exception. These electricians are based in Gilbert.',
    districts: ['Heritage District', 'Val Vista Lakes', 'Power Ranch', 'Agritopia', 'Seville'],
    zips: ['85233', '85234', '85295', '85296', '85297'],
    nearby: ['chandler', 'mesa'],
  },
  {
    slug: 'glendale',
    name: 'Glendale',
    intro:
      'Glendale spans historic bungalows around Murphy Park and the newer master-planned areas near Arrowhead and Westgate. Expect aluminum-wiring remediation and panel replacements on the older west-side homes, and standard service and remodel work further north. Every company below has a Glendale address.',
    districts: ['Historic Downtown Glendale', 'Arrowhead Ranch', 'Westgate', 'Sahuaro Ranch'],
    zips: ['85301', '85302', '85306', '85308', '85310'],
    nearby: ['peoria'],
  },
  {
    slug: 'peoria',
    name: 'Peoria',
    intro:
      'Peoria stretches a long way north, from the older grid near Old Town up into Vistancia. Newer neighborhoods drive most of the demand — pool equipment, EV charging, landscape and low-voltage lighting, generator transfer switches — with panel work concentrated in the south. The electricians listed here are based in Peoria.',
    districts: ['Old Town Peoria', 'Vistancia', 'Fletcher Heights', 'Lake Pleasant'],
    zips: ['85345', '85381', '85382', '85383'],
    nearby: ['glendale'],
  },
];

const BY_SLUG = new Map(CITIES.map((c) => [c.slug, c]));

export function getCity(slug) {
  return BY_SLUG.get(String(slug ?? '').toLowerCase()) ?? null;
}

/** Absolute-from-root paths for the sitemap. */
export const cityPaths = CITIES.map((c) => `/electricians/${c.slug}`);
