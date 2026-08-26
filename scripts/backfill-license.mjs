#!/usr/bin/env node
/**
 * Backfill licenseNumber / licenseClass onto records that were imported before
 * those fields existed on the collection.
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
import PocketBase from 'pocketbase';
import 'dotenv/config';
import { parseCsv, mapHeaders, normalizeName } from './lib/normalize.mjs';

const COLLECTION = 'electrical_companies';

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

// ---- connect ------------------------------------------------------------
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');
pb.autoCancellation(false);

const { POCKETBASE_ADMIN_EMAIL: email, POCKETBASE_ADMIN_PASSWORD: password } = process.env;
if (email && password) {
    try { await pb.admins.authWithPassword(email, password); } catch { /* open rules are fine */ }
}

const records = await pb.collection(COLLECTION).getFullList({ batch: 500 });
console.log(`${records.length} records in PocketBase`);

if (records.length && !('licenseNumber' in records[0])) {
    console.error('\nThe collection has no licenseNumber field yet — add it in the admin UI first.');
    process.exit(1);
}

// ---- match and patch ----------------------------------------------------
const stats = { matched: 0, updated: 0, alreadySet: 0, unmatched: 0, failed: 0 };
const unmatched = [];

for (const record of records) {
    const hit = source.get(key(record.companyName, record.city));
    if (!hit) { stats.unmatched++; unmatched.push(record.companyName); continue; }
    stats.matched++;

    const patch = {};
    if (hit.licenseNumber && (force || !record.licenseNumber)) patch.licenseNumber = hit.licenseNumber;
    if (hit.licenseClass && (force || !record.licenseClass)) patch.licenseClass = hit.licenseClass;

    if (Object.keys(patch).length === 0) { stats.alreadySet++; continue; }
    if (dryRun) { stats.updated++; continue; }

    try {
        await pb.collection(COLLECTION).update(record.id, patch);
        stats.updated++;
        if (stats.updated % 50 === 0) console.log(`  …${stats.updated}`);
    } catch (e) {
        stats.failed++;
        console.error(`  ✗ ${record.companyName}: ${e?.response?.message ?? e.message}`);
    }
}

console.log(`\nMatched ${stats.matched} · ${dryRun ? 'would update' : 'updated'} ${stats.updated} · already set ${stats.alreadySet} · failed ${stats.failed}`);
console.log(`Unmatched records (not in this CSV): ${stats.unmatched}`);
if (unmatched.length) console.log(`  e.g. ${unmatched.slice(0, 5).join(', ')}`);
if (dryRun) console.log('\n--dry-run — nothing written.');
