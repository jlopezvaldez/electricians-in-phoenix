#!/usr/bin/env node
/**
 * Backfill licenseNumber / licenseClass onto records in src/data/listings.json
 * that don't have them yet.
 *
 *   node scripts/backfill-license.mjs data/roc-r-11-sites.csv --dry-run
 *   node scripts/backfill-license.mjs data/roc-r-11-sites.csv
 *
 * Matches CSV rows to stored records by normalized name + city. Only fills
 * blanks — an existing value is never overwritten.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseCsv, mapHeaders, normalizeName } from './lib/normalize.mjs';
import { loadListings, saveListings, timestamp } from './lib/store.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const force = args.includes('--force'); // also overwrite non-empty values

if (!file) {
    console.error('Usage: node scripts/backfill-license.mjs <file.csv> [--dry-run] [--force]');
    process.exit(1);
}

const key = (name, city) =>
    `${normalizeName(name).toLowerCase().replace(/[^a-z0-9]/g, '')}|${String(city ?? '').toLowerCase().trim()}`;

// ---- read the CSV -------------------------------------------------------
const rows = parseCsv(fs.readFileSync(path.resolve(file), 'utf8'));
const header = rows[0];
const cols = mapHeaders(header);

for (const f of ['licenseNumber', 'licenseClass']) {
    if (cols[f] === undefined) {
        console.error(`CSV has no ${f} column. Re-run scripts/extract-roc.mjs to regenerate it.`);
        process.exit(1);
    }
}

const source = new Map();
for (const row of rows.slice(1)) {
    const name = (row[cols.companyName] ?? '').trim();
    const city = (row[cols.city] ?? '').trim();
    if (!name) continue;
    source.set(key(name, city), {
        licenseNumber: (row[cols.licenseNumber] ?? '').trim(),
        licenseClass: (row[cols.licenseClass] ?? '').trim().toUpperCase(),
    });
}
console.log(`\n${source.size} licence records in ${path.basename(file)}`);

const records = loadListings();
console.log(`${records.length} records in listings.json`);

// ---- match and patch ----------------------------------------------------
const stats = { matched: 0, updated: 0, alreadySet: 0, unmatched: 0 };
const unmatched = [];

for (const record of records) {
    const hit = source.get(key(record.companyName, record.city));
    if (!hit) { stats.unmatched++; unmatched.push(record.companyName); continue; }
    stats.matched++;

    const patch = {};
    if (hit.licenseNumber && (force || !record.licenseNumber)) patch.licenseNumber = hit.licenseNumber;
    if (hit.licenseClass && (force || !record.licenseClass)) patch.licenseClass = hit.licenseClass;

    if (Object.keys(patch).length === 0) { stats.alreadySet++; continue; }
    Object.assign(record, patch, { updated: timestamp() });
    stats.updated++;
}

if (!dryRun && stats.updated > 0) saveListings(records);

console.log(`\nMatched ${stats.matched} · ${dryRun ? 'would update' : 'updated'} ${stats.updated} · already set ${stats.alreadySet}`);
console.log(`Unmatched records (not in this CSV): ${stats.unmatched}`);
if (unmatched.length) console.log(`  e.g. ${unmatched.slice(0, 5).join(', ')}`);
if (dryRun) console.log('\n--dry-run — nothing written.');
