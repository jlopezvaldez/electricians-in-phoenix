#!/usr/bin/env node
/**
 * Import electrician listings from a CSV into PocketBase.
 *
 * Source-agnostic on purpose: point it at an AZ ROC extract, a purchased list,
 * a Places API export, or a hand-built sheet. Column names are matched loosely
 * (see HEADER_ALIASES in lib/normalize.mjs).
 *
 * Everything lands with live=false so nothing is published until you review it.
 *
 *   node scripts/import-listings.mjs data/roc-electricians.csv --dry-run
 *   node scripts/import-listings.mjs data/roc-electricians.csv
 *   node scripts/import-listings.mjs data/list.csv --all --publish
 *
 * Env (put in .env):
 *   POCKETBASE_URL, POCKETBASE_ADMIN_EMAIL, POCKETBASE_ADMIN_PASSWORD
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import PocketBase from 'pocketbase';
import 'dotenv/config';
import {
    parseCsv, mapHeaders, normalizePhone, normalizeZip, normalizeUrl,
    normalizeName, titleCaseCity, METRO_CITIES, dedupeKeys,
} from './lib/normalize.mjs';

const COLLECTION = 'electrical_companies';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const has = (flag) => args.includes(flag);
const dryRun = has('--dry-run');
// The AZ ROC posting list has no phone column, so allow phone-less imports.
const allowNoPhone = has('--allow-no-phone');
const allCities = has('--all');
const publish = has('--publish');

if (!file) {
    console.error('Usage: node scripts/import-listings.mjs <file.csv> [--dry-run] [--all] [--publish]');
    process.exit(1);
}

const rows = parseCsv(fs.readFileSync(path.resolve(file), 'utf8'));
if (rows.length < 2) {
    console.error('CSV has no data rows.');
    process.exit(1);
}

const cols = mapHeaders(rows[0]);
if (cols.companyName === undefined) {
    console.error('Could not find a company-name column. Headers seen:', rows[0].join(', '));
    process.exit(1);
}

const cell = (row, field) =>
    cols[field] === undefined ? '' : (row[cols[field]] ?? '').trim();

const stats = {
    read: 0, noName: 0, noPhone: 0, outOfArea: 0,
    dupeInFile: 0, dupeInDb: 0, created: 0, failed: 0,
};

// ---- Build the candidate list -------------------------------------------
const seen = new Set();
const candidates = [];

for (const row of rows.slice(1)) {
    stats.read++;

    const companyName = normalizeName(cell(row, 'companyName'));
    if (!companyName) { stats.noName++; continue; }

    const phone = normalizePhone(cell(row, 'phone'));
    // A listing with no phone is a weak listing — but ROC data arrives without
    // one, so --allow-no-phone lets it through to be enriched later.
    if (!phone && !allowNoPhone) { stats.noPhone++; continue; }

    const city = titleCaseCity(cell(row, 'city'));
    if (!allCities && !METRO_CITIES.has(city.toLowerCase())) { stats.outOfArea++; continue; }

    // Field names and types mirror the electrical_companies collection:
    // companyName, phone, href, rating, body, city, zip, address, userEmail, live.
    // Every one of those is a text field except userEmail (email) and live (bool),
    // so `rating` is written as a string, not a number.
    const record = {
        companyName,
        phone,
        href: normalizeUrl(cell(row, 'href')),
        rating: '',
        body: cell(row, 'body'),
        city,
        zip: normalizeZip(cell(row, 'zip')),
        address: cell(row, 'address'),
        // Written only if the collection has these fields (see pick()).
        licenseNumber: cell(row, 'licenseNumber'),
        licenseClass: cell(row, 'licenseClass').toUpperCase(),
    };

    const rating = parseFloat(cell(row, 'rating'));
    if (Number.isFinite(rating) && rating > 0 && rating <= 5) record.rating = rating.toFixed(1);

    const keys = dedupeKeys(record);
    if (keys.some((k) => seen.has(k))) { stats.dupeInFile++; continue; }
    keys.forEach((k) => seen.add(k));

    candidates.push(record);
}

console.log(`\nParsed ${stats.read} rows → ${candidates.length} candidates`);
console.log(`  skipped: ${stats.noName} no name · ${stats.noPhone} no phone · ${stats.outOfArea} outside metro · ${stats.dupeInFile} dupes in file`);

if (candidates.length === 0) process.exit(0);

// ---- Connect ------------------------------------------------------------
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');
pb.autoCancellation(false);

// Admin auth is optional — it's only needed when the collection's API rules
// are locked down. With open rules the create/list calls work unauthenticated.
const { POCKETBASE_ADMIN_EMAIL: email, POCKETBASE_ADMIN_PASSWORD: password } = process.env;
let authed = false;

if (email && password) {
    try {
        await pb.admins.authWithPassword(email, password);
        authed = true;
    } catch (e) {
        console.error('\nAdmin login failed:', e?.response?.message ?? e.message);
        process.exit(1);
    }
}

// Reading the collection schema needs admin rights. Without them, fall back to
// the known field list for electrical_companies.
const SCHEMA_FALLBACK = ['companyName', 'phone', 'href', 'rating', 'body',
    'city', 'zip', 'address', 'userEmail', 'live', 'licenseNumber', 'licenseClass'];

let fields;
if (authed) {
    const collection = await pb.collections.getOne(COLLECTION);
    fields = new Set(collection.schema.map((f) => f.name));
} else {
    // Probe a real record for its keys, so newly added fields are picked up
    // automatically rather than needing this list kept in sync by hand.
    try {
        const probe = await pb.collection(COLLECTION).getList(1, 1);
        const sample = probe.items[0];
        if (sample) {
            const system = new Set(['id', 'collectionId', 'collectionName', 'created', 'updated']);
            fields = new Set(Object.keys(sample).filter((k) => !system.has(k)));
            console.log(`  (unauthenticated — detected ${fields.size} fields from an existing record)`);
        }
    } catch { /* fall through to the static list */ }

    if (!fields) {
        fields = new Set(SCHEMA_FALLBACK);
        console.log('  (unauthenticated — assuming the standard field list)');
    }
}
const expected = ['companyName', 'phone', 'href', 'rating', 'body', 'city', 'zip', 'address', 'live'];
const missing = expected.filter((f) => !fields.has(f));
if (missing.length) {
    console.error(`\nCollection is missing expected field(s): ${missing.join(', ')}`);
    process.exit(1);
}
// The register's license number is folded into `body`, since the collection
// has no dedicated field for it.
const hasFeatured = fields.has('featured');

const pick = (record) =>
    Object.fromEntries(Object.entries(record).filter(([k, v]) => fields.has(k) && v !== '' && v !== undefined));

// ---- Dedupe against what's already stored -------------------------------
let existing = [];
try {
    existing = await pb.collection(COLLECTION).getFullList({ batch: 500, fields: 'companyName,phone,city' });
    console.log(`  ${existing.length} listings already in PocketBase`);
} catch (e) {
    console.warn(`  ⚠  could not list existing records (${e?.response?.message ?? e.message}) — skipping the duplicate check`);
}
const existingKeys = new Set(existing.flatMap(dedupeKeys));

const toCreate = candidates.filter((c) => {
    if (dedupeKeys(c).some((k) => existingKeys.has(k))) { stats.dupeInDb++; return false; }
    return true;
});

console.log(`\n${toCreate.length} new listings to create (${stats.dupeInDb} already present)`);

if (dryRun) {
    console.log('\n--dry-run — nothing written. Sample:\n');
    for (const c of toCreate.slice(0, 10)) {
        console.log(`  ${c.companyName} · ${c.phone || 'no phone'} · ${c.city} ${c.zip} · ${c.href || 'no site'}`);
    }
    process.exit(0);
}

// ---- Write --------------------------------------------------------------
for (const record of toCreate) {
    try {
        await pb.collection(COLLECTION).create({
            ...pick(record),
            live: publish,                       // default false: review first
            ...(hasFeatured ? { featured: false } : {}),
        });
        stats.created++;
        if (stats.created % 25 === 0) console.log(`  …${stats.created}`);
    } catch (e) {
        stats.failed++;
        console.error(`  ✗ ${record.companyName}: ${e?.response?.message ?? e.message}`);
    }
}

console.log(`\nDone. Created ${stats.created}, failed ${stats.failed}.`);
console.log(publish
    ? 'Published live. Spot-check them on the homepage.'
    : 'All created with live=false — review in the PocketBase admin, then flip live=true.');
