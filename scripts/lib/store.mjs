/**
 * Read/write access to src/data/listings.json, the directory's only database.
 *
 * Shared by every script here and by the dev-only /admin page. The deployed
 * site never imports this file; it reads the JSON through src/lib/listings.js.
 *
 * Contact emails (`userEmail`) are kept out of listings.json. That file is
 * committed to git, and /submit promises the address is never published. They
 * live in data/listing-contacts.json, which is gitignored, and are joined back
 * on by id when listings are loaded here.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    dedupeKeys, normalizePhone, normalizeUrl, normalizeZip, titleCaseCity,
} from './normalize.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const LISTINGS_FILE = path.join(ROOT, 'src/data/listings.json');
export const CONTACTS_FILE = path.join(ROOT, 'data/listing-contacts.json');

export const PLAN_IDS = ['basic', 'featured', 'sponsor'];

/** Key order in the file. Anything unknown follows, alphabetically. */
const FIELD_ORDER = [
    'id', 'companyName', 'live', 'plan', 'featured', 'phone', 'href', 'address',
    'city', 'zip', 'rating', 'ratingSource', 'reviewCount', 'licenseNumber', 'licenseClass',
    'body', 'placeId',
    'placesRefreshedAt', 'created', 'updated',
];

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Same shape PocketBase used: "2024-04-05 21:27:41.101Z". */
export const timestamp = () => new Date().toISOString().replace('T', ' ');

function readJson(file, fallback) {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Write to a temp file and rename, so a crash can't leave half a file. */
function writeJson(file, value) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`);
    fs.renameSync(tmp, file);
}

function orderKeys(record) {
    const known = FIELD_ORDER.filter((k) => record[k] !== undefined);
    const extra = Object.keys(record)
        .filter((k) => !FIELD_ORDER.includes(k) && record[k] !== undefined)
        .sort();
    return Object.fromEntries([...known, ...extra].map((k) => [k, record[k]]));
}

/** @returns {Record<string, any>[]} */
export function loadListings() {
    const contacts = readJson(CONTACTS_FILE, {});
    return readJson(LISTINGS_FILE, []).map((r) =>
        contacts[r.id] ? { ...r, userEmail: contacts[r.id] } : r
    );
}

/** @param {Record<string, any>[]} records */
export function saveListings(records) {
    // Start from the contacts already on disk: a record without a `userEmail`
    // key means "not loaded", not "deleted". An empty string deletes it.
    const contacts = readJson(CONTACTS_FILE, {});

    const rows = records.map(({ userEmail, ...record }) => {
        if (userEmail) contacts[record.id] = userEmail;
        else if (userEmail === '') delete contacts[record.id];
        return orderKeys(record);
    });
    rows.sort((a, b) => compare(a.companyName, b.companyName) || compare(a.id, b.id));

    // Contacts first: if this fails, listings.json is untouched.
    if (fs.existsSync(CONTACTS_FILE) || Object.keys(contacts).length > 0) {
        writeJson(CONTACTS_FILE, Object.fromEntries(
            Object.entries(contacts).sort(([a], [b]) => compare(a, b))
        ));
    }
    writeJson(LISTINGS_FILE, rows);
}

/** 15 characters of [a-z0-9]: the shape profile URLs are parsed with. */
function newId(taken) {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (;;) {
        const id = Array.from({ length: 15 }, () => alphabet[crypto.randomInt(36)]).join('');
        if (!taken.has(id)) return id;
    }
}

/**
 * Tidy whichever fields are present and throw a readable error on bad input.
 * Setting `plan` also syncs the older `featured`/`sponsored` flags, so the two
 * can never disagree.
 */
export function cleanFields(input) {
    const out = { ...input };

    for (const key of ['companyName', 'phone', 'href', 'address', 'city', 'zip',
        'rating', 'ratingSource', 'reviewCount', 'licenseNumber', 'licenseClass', 'body',
        'userEmail']) {
        if (out[key] !== undefined) out[key] = String(out[key] ?? '').trim();
    }

    const normalized = (key, fn, hint) => {
        if (!out[key]) return;
        const value = fn(out[key]);
        if (!value) throw new Error(`"${out[key]}" is not a valid ${hint}`);
        out[key] = value;
    };

    if (out.companyName === '') throw new Error('Company name is required');
    normalized('phone', normalizePhone, 'phone number, use 10 digits like (602) 555-0142');
    normalized('zip', normalizeZip, 'ZIP code, use 5 digits');
    normalized('href', (v) => {
        const url = normalizeUrl(v);
        return /^https?:\/\//i.test(url) ? url : '';
    }, 'website address');
    normalized('rating', (v) => {
        const n = Number(v);
        return n >= 0 && n <= 5 ? v : ''; // 0 means unrated and isn't shown
    }, 'rating, use a number from 0 to 5');
    normalized('reviewCount', (v) => (/^\d+$/.test(v) ? v : ''), 'review count, use a whole number');
    normalized('userEmail', (v) => (/^\S+@\S+\.\S+$/.test(v) ? v : ''), 'email address');

    // City pages match on the exact name, so "mesa" has to be stored as "Mesa".
    if (out.city) out.city = titleCaseCity(out.city);
    if (out.licenseClass) out.licenseClass = out.licenseClass.toUpperCase();

    if (out.plan !== undefined) {
        const plan = String(out.plan).trim().toLowerCase();
        if (!PLAN_IDS.includes(plan)) throw new Error(`Plan must be one of: ${PLAN_IDS.join(', ')}`);
        out.plan = plan;
        out.featured = plan !== 'basic';
        out.sponsored = undefined; // dropped on save; `plan` replaces it
    }
    return out;
}

/** Existing listings with the same phone, or the same name in the same city. */
export function findDuplicates(record, records = loadListings()) {
    const keys = new Set(dedupeKeys(record));
    return records.filter((r) => r.id !== record.id && dedupeKeys(r).some((k) => keys.has(k)));
}

/** Another live sponsor in the same city. Only one can hold the slot. */
export function sponsorConflict(record, records = loadListings()) {
    if (record.plan !== 'sponsor' || !record.live) return null;
    return records.find((r) =>
        r.id !== record.id && r.live && r.plan === 'sponsor' && r.city === record.city) ?? null;
}

function assertSponsorFree(record, records) {
    const other = sponsorConflict(record, records);
    if (other) {
        throw new Error(`${other.companyName} (${other.id}) is already the ${record.city || 'city'} sponsor. Move it to another plan first.`);
    }
}

/** Add several listings in one write. Each is unpublished unless `live` is true. */
export function addListings(inputs) {
    const records = loadListings();
    const taken = new Set(records.map((r) => r.id));
    const now = timestamp();

    const added = inputs.map((input) => {
        const fields = cleanFields(input);
        if (!fields.companyName) throw new Error('Company name is required');
        const record = {
            phone: '', href: '', address: '', city: '', zip: '', rating: '',
            licenseNumber: '', licenseClass: '', body: '', featured: false,
            ...fields,
            id: newId(taken),
            live: fields.live === true,
            created: now,
            updated: now,
        };
        taken.add(record.id);
        assertSponsorFree(record, records);
        records.push(record);
        return record;
    });

    if (added.length) saveListings(records);
    return added;
}

/** Apply a partial change to one listing and return the result. */
export function updateListing(id, patch) {
    const records = loadListings();
    const i = records.findIndex((r) => r.id === id);
    if (i === -1) throw new Error(`No listing with id "${id}"`);

    const next = { ...records[i], ...cleanFields(patch), id, updated: timestamp() };
    // Only when this change touches the slot, so unrelated edits always work.
    if (['plan', 'live', 'city'].some((k) => k in patch)) assertSponsorFree(next, records);

    records[i] = next;
    saveListings(records);
    return next;
}
