/**
 * The directory's data layer. Listings live in src/data/listings.json, which is
 * bundled into the server at build time, so every lookup here is in memory and
 * a data change goes live with the next deploy.
 *
 * Server-only: importing this from a client <script> would ship every record,
 * unpublished ones included, to the browser.
 */
import data from '../data/listings.json';
import advertised from '../data/company-services.json';
import { sortByTier, tierOf } from './plans.js';

/** @type {Record<string, any>[]} */
const ALL = data;

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Published listings, A–Z. */
const LIVE = ALL.filter((r) => r.live === true).sort(
    (a, b) => compare(a.companyName, b.companyName) || compare(a.id, b.id)
);

/** Published listings, paid placement first, then A–Z. */
const RANKED = sortByTier(LIVE);

const BY_ID = new Map(LIVE.map((r) => [r.id, r]));

const SEARCH_FIELDS = ['companyName', 'city', 'zip', 'address'];

function matches(record, needle) {
    return SEARCH_FIELDS.some((f) => String(record[f] ?? '').toLowerCase().includes(needle));
}

/**
 * A page of published electricians, optionally narrowed to one city and/or a
 * free-text search. Always returns the full shape, so callers can render an
 * empty state instead of a blank grid.
 *
 * @returns {Promise<{ items: Record<string, any>[], totalItems: number, totalPages: number, page: number }>}
 */
export async function getElectricians({ q = '', city = '', limit = 24, page = 1 } = {}) {
    const needle = String(q ?? '').toLowerCase();
    const found = RANKED.filter(
        (r) => (!city || r.city === city) && (!needle || matches(r, needle))
    );
    const totalPages = Math.ceil(found.length / limit);
    // ?page=999 shows the last page rather than an empty list.
    const current = Math.max(1, Math.min(page, totalPages));
    const start = (current - 1) * limit;

    return {
        items: found.slice(start, start + limit),
        totalItems: found.length,
        totalPages,
        page: current,
    };
}

// R-11 is the residential class; CR-11 covers residential and commercial.
const RESIDENTIAL_CLASSES = new Set(['R-11', 'CR-11']);

/**
 * Published listings whose license class on file covers homes. Listings with no
 * class on file are left out, not guessed at.
 *
 * @returns {Promise<Record<string, any>[]>}
 */
export async function getResidentialElectricians() {
    return RANKED.filter((r) =>
        RESIDENTIAL_CLASSES.has(String(r.licenseClass ?? '').trim().toUpperCase())
    );
}

/** When the companies' websites were last read for services and areas. */
export const SERVICES_CHECKED = advertised.checked;

/**
 * What a company's own website says it does and where it says it works, each
 * with the page that says so. Empty objects when we have nothing on file.
 *
 * @returns {{ services: Record<string, string>, areas: Record<string, string> }}
 */
export function getAdvertised(id) {
    /** @type {Record<string, any>} */
    const companies = advertised.companies;
    return companies[id] ?? { services: {}, areas: {} };
}

/**
 * Published listings whose website advertises a service, paid first.
 * @returns {Record<string, any>[]}
 */
export function getByService(key) {
    return RANKED.filter((r) => key in getAdvertised(r.id).services);
}

/**
 * Published listings based elsewhere whose website names a city as a service area.
 * @returns {Record<string, any>[]}
 */
export function getServingCity(city) {
    return RANKED.filter((r) => r.city !== city && city in getAdvertised(r.id).areas);
}

const hash = (s) => {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    // Final mix, so ids that share a seed prefix still spread out.
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return (h ^ (h >>> 13)) >>> 0;
};

/**
 * A few listings to show beside an article. Paid ones come first; the rest are
 * in an order that is fixed per page but differs between pages, so free
 * listings share the exposure instead of the letter A getting all of it.
 *
 * @param {Record<string, any>[]} items
 * @param {string} seed
 * @returns {Record<string, any>[]}
 */
export function pickListings(items, seed, limit = 3) {
    const mixed = [...items].sort((a, b) => hash(seed + a.id) - hash(seed + b.id));
    return sortByTier(mixed).slice(0, limit);
}

/** Listings on the Featured plan (or with the older `featured` flag), A–Z. */
export async function getFeatured({ limit = 1 } = {}) {
    return LIVE.filter((r) => tierOf(r) === 'featured').slice(0, limit);
}

/**
 * The City Sponsor for one city (Phoenix → the homepage card), or []. A company
 * can sponsor a city it isn't based in: set `sponsorCity` on its listing.
 *
 * With no Phoenix sponsor, the homepage falls back to the first listing that
 * has only the original `featured` flag. A listing with an explicit
 * `plan: "featured"` doesn't qualify: that plan doesn't include the card.
 */
export async function getSponsor({ city = 'Phoenix' } = {}) {
    const sponsor = LIVE.find((r) => (r.sponsorCity || r.city) === city && tierOf(r) === 'sponsor');
    if (sponsor) return [sponsor];
    if (city !== 'Phoenix') return [];
    return LIVE.filter((r) => r.featured === true && !r.plan).slice(0, 1);
}

/** Every published listing, trimmed to what /sitemap-listings.xml needs. */
export async function getAllLiveListings() {
    return LIVE.map(({ id, companyName, updated }) => ({ id, companyName, updated }));
}

/** A single published listing, for the profile page. Null when not found. */
export async function getElectricianById(id) {
    return BY_ID.get(id) ?? null;
}
