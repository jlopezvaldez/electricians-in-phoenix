#!/usr/bin/env node
/**
 * One-time export: PocketBase `electrical_companies` → src/data/listings.json.
 *
 *   node scripts/export-pocketbase.mjs                          # local PocketBase
 *   node scripts/export-pocketbase.mjs https://my-app.pockethost.io --dry-run
 *   node scripts/export-pocketbase.mjs https://my-app.pockethost.io
 *
 * If listings.json already exists the export is MERGED into it: listings that
 * are missing get added, and when both sides have the same id the one updated
 * most recently wins. Nothing already in the file is dropped. Pass --overwrite
 * to discard the file and start again from this PocketBase alone.
 *
 * URL: CLI argument, then POCKETBASE_URL, then http://127.0.0.1:8090.
 *
 * If the collection's API rules hide unpublished records, set
 * POCKETBASE_ADMIN_EMAIL and POCKETBASE_ADMIN_PASSWORD so they are included.
 */
import path from 'node:path';
import process from 'node:process';
import 'dotenv/config';
import {
    CONTACTS_FILE, LISTINGS_FILE, findDuplicates, loadListings, saveListings,
} from './lib/store.mjs';

const COLLECTION = 'electrical_companies';
const PER_PAGE = 500;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const overwrite = args.includes('--overwrite');
const base = (args.find((a) => !a.startsWith('--'))
    || process.env.POCKETBASE_URL
    || 'http://127.0.0.1:8090').replace(/\/+$/, '');

function fail(message) {
    console.error(`\n✗ ${message}\nNothing was written.`);
    process.exit(1);
}

async function login() {
    const { POCKETBASE_ADMIN_EMAIL: identity, POCKETBASE_ADMIN_PASSWORD: password } = process.env;
    if (!identity || !password) return null;

    // PocketBase 0.23 moved admins into the _superusers collection.
    for (const route of ['/api/admins/auth-with-password', '/api/collections/_superusers/auth-with-password']) {
        const res = await fetch(base + route, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identity, password }),
        });
        if (res.ok) return (await res.json()).token;
    }
    return fail('Admin login failed. Fix or clear POCKETBASE_ADMIN_* in .env.');
}

async function fetchAll(token) {
    const records = [];
    for (let page = 1; ; page++) {
        const url = `${base}/api/collections/${COLLECTION}/records?page=${page}&perPage=${PER_PAGE}&sort=id`;
        const res = await fetch(url, { headers: token ? { Authorization: token } : {} });
        if (!res.ok) fail(`${url} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);

        const data = await res.json();
        records.push(...data.items);
        if (page >= data.totalPages) {
            if (records.length !== data.totalItems) {
                fail(`Expected ${data.totalItems} records but received ${records.length}.`);
            }
            return records;
        }
    }
}

console.log(`Exporting ${COLLECTION} from ${base}`);

let token;
let incoming;
try {
    token = await login();
    incoming = await fetchAll(token);
} catch (e) {
    fail(`Could not reach ${base}: ${e.cause?.message ?? e.message}`);
}
if (incoming.length === 0) fail('The collection came back empty.');

// PocketBase bookkeeping that means nothing outside PocketBase.
incoming = incoming.map(({ collectionId, collectionName, expand, ...record }) => record);

const unpublished = incoming.filter((r) => !r.live).length;
console.log(`  ${incoming.length} records received (${incoming.length - unpublished} live, ${unpublished} unpublished)`);
if (!token && unpublished === 0) {
    console.warn('  ⚠  No unpublished records. The API rules may be hiding them; set POCKETBASE_ADMIN_* and re-run to be sure.');
}

const existing = overwrite ? [] : loadListings();
const byId = new Map(existing.map((r) => [r.id, r]));
const added = [];
let refreshed = 0;

for (const record of incoming) {
    const current = byId.get(record.id);
    if (!current) {
        added.push(record);
        byId.set(record.id, record);
    } else if (String(record.updated) > String(current.updated)) {
        refreshed++;
        byId.set(record.id, { ...current, ...record });
    }
}
const result = [...byId.values()];

if (existing.length) {
    console.log(`  merging into ${existing.length} existing listings: ${added.length} new, ${refreshed} refreshed`);

    // The same company can exist under a different id in another database.
    const twins = added.flatMap((r) => findDuplicates(r, existing).map((d) => [r, d]));
    if (twins.length) {
        console.warn(`\n  ⚠  ${twins.length} possible duplicate(s). Set live=false on the one you don't want:`);
        for (const [r, d] of twins) console.warn(`     ${r.companyName} (${r.id}, live=${r.live}) ≈ ${d.companyName} (${d.id}, live=${d.live})`);
    }
}

if (dryRun) {
    console.log(`\n--dry-run: would write ${result.length} listings. Nothing written.`);
    process.exit(0);
}

saveListings(result);
console.log(`\nWrote ${result.length} listings (${result.filter((r) => r.live).length} live) to ${path.relative(process.cwd(), LISTINGS_FILE)}`);
console.log(`Contact emails went to ${path.relative(process.cwd(), CONTACTS_FILE)}, which is gitignored.`);
