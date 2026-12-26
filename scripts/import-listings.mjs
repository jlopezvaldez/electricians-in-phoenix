#!/usr/bin/env node
/**
 * Import electrician listings from a CSV into src/data/listings.json.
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
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
    parseCsv, mapHeaders, normalizePhone, normalizeZip, normalizeUrl,
    normalizeName, titleCaseCity, METRO_CITIES, dedupeKeys,
} from './lib/normalize.mjs';
import { addListings, loadListings } from './lib/store.mjs';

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
    dupeInFile: 0, dupeInDb: 0,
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

    // Everything is stored as text, `rating` included.
    const record = {
        companyName,
        phone,
        href: normalizeUrl(cell(row, 'href')),
        rating: '',
        body: cell(row, 'body'),
        city,
        zip: normalizeZip(cell(row, 'zip')),
        address: cell(row, 'address'),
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

// ---- Dedupe against what's already stored -------------------------------
const existing = loadListings();
console.log(`  ${existing.length} listings already in listings.json`);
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
// One write for the whole batch. live defaults to false: review first.
const created = addListings(toCreate.map((record) => ({ ...record, live: publish })));

console.log(`\nDone. Created ${created.length}.`);
console.log(publish
    ? 'Marked live. Spot-check them with `npm run dev`, then commit and push.'
    : 'All created with live=false — review them at /admin under `npm run dev`.');
