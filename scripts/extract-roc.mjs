#!/usr/bin/env node
/**
 * Pull electrical contractors out of the AZ ROC "Current Active Contractor
 * Licenses" posting list and write a CSV shaped for import-listings.mjs.
 *
 *   node scripts/extract-roc.mjs ROC_Posting-List_2026-08-24.csv
 *   node scripts/extract-roc.mjs list.csv --class R-11,CR-11 --out data/electrical.csv
 *   node scripts/extract-roc.mjs list.csv --statewide
 *
 * Electrical classifications:
 *   R-11   residential electrical           (default)
 *   CR-11  dual residential + commercial
 *   C-11   commercial electrical
 * (A-11 is Steel and Aluminum Erection — not electrical. Don't include it.)
 *
 * The posting list has no phone or website columns, so those come out blank.
 * Fill websites with scripts/find-websites.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseCsv, normalizeZip, titleCaseCity, METRO_CITIES } from './lib/normalize.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const opt = (f, d) => { const i = args.indexOf(f); return i !== -1 && args[i + 1] ? args[i + 1] : d; };
const statewide = args.includes('--statewide');

if (!file) {
    console.error('Usage: node scripts/extract-roc.mjs <posting-list.csv> [--class R-11] [--statewide] [--out file.csv]');
    process.exit(1);
}

const wanted = new Set(opt('--class', 'R-11').split(',').map((s) => s.trim().toUpperCase()));
const outPath = path.resolve(opt('--out', `data/roc-${[...wanted].join('-').toLowerCase()}.csv`));

const rows = parseCsv(fs.readFileSync(path.resolve(file), 'utf8'));

// Row 0 is a "File created…" banner; the real header is row 1.
const headerIdx = rows.findIndex((r) => r.includes('License No') && r.includes('Business Name'));
if (headerIdx === -1) {
    console.error('Could not find the ROC header row (expected "License No" and "Business Name").');
    process.exit(1);
}
const header = rows[headerIdx];
const col = (name) => header.indexOf(name);

const C = {
    license: col('License No'),
    name: col('Business Name'),
    dba: col('Doing Business As'),
    cls: col('Class'),
    address: col('Address'),
    city: col('City'),
    state: col('State'),
    zip: col('Zip'),
    issued: col('Issued Date'),
    status: col('Status'),
};

/** Tidy the ALL-CAPS/inconsistent casing the register uses, keeping initialisms. */
function cleanName(raw) {
    let s = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (s === s.toUpperCase() && /[A-Z]{4,}/.test(s)) {
        s = s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
    }
    return s
        .replace(/\bLlc\b/g, 'LLC')
        .replace(/\bInc\.?\b/g, 'Inc')
        .replace(/\bCo\.?\b(?!\w)/g, 'Co')
        .replace(/\bDba\b/gi, 'DBA')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Street addresses in the register are a mix of Title Case and SHOUTING. */
function cleanAddress(raw) {
    let s = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (s === s.toUpperCase() && /[A-Z]{3,}/.test(s)) {
        s = s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
    }
    // Keep directionals and unit markers conventional.
    return s
        .replace(/\b(N|S|E|W|NE|NW|SE|SW)\b/gi, (m) => m.toUpperCase())
        .replace(/\b(Ste|Apt|Unit|Bldg|Rd|Dr|Ln|Ave|Blvd|Ct|Pl|Cir|Hwy|Pkwy|St)\b/gi,
                 (m) => m[0].toUpperCase() + m.slice(1).toLowerCase())
        .trim();
}

const CLASS_LABEL = {
    'R-11': 'residential electrical',
    'CR-11': 'residential and commercial electrical',
    'C-11': 'commercial electrical',
};

const out = [];
const skipped = { class: 0, inactive: 0, outOfArea: 0, noName: 0 };

for (const row of rows.slice(headerIdx + 1)) {
    if (row.length < header.length) continue;

    const cls = (row[C.cls] ?? '').trim().toUpperCase();
    if (!wanted.has(cls)) { skipped.class++; continue; }

    if ((row[C.status] ?? '').trim() !== 'Active') { skipped.inactive++; continue; }

    const city = titleCaseCity(row[C.city]);
    if (!statewide && !METRO_CITIES.has(city.toLowerCase())) { skipped.outOfArea++; continue; }

    // Prefer the trading name over the registered entity name where one exists.
    const dba = cleanName(row[C.dba]);
    const legal = cleanName(row[C.name]);
    const companyName = dba || legal;
    if (!companyName) { skipped.noName++; continue; }

    const license = (row[C.license] ?? '').trim();
    const issuedYear = (row[C.issued] ?? '').slice(0, 4);
    const label = CLASS_LABEL[cls] ?? 'electrical';

    // Everything in this sentence comes straight off the public register.
    const body = [
        `Licensed ${label} contractor in ${city}, Arizona. `,
        `Arizona ROC license #${license} (${cls})`,
        issuedYear ? `, active since ${issuedYear}.` : '.',
        dba && legal && dba !== legal ? ` Registered as ${legal}.` : '',
    ].join('');

    out.push({
        companyName,
        phone: '',
        href: '',
        address: cleanAddress(row[C.address]),
        city,
        zip: normalizeZip(row[C.zip]),
        rating: '',
        body,
        licenseNumber: license,
        licenseClass: cls,
    });
}

out.sort((a, b) => a.companyName.localeCompare(b.companyName));

const cols = ['companyName', 'phone', 'href', 'address', 'city', 'zip', 'rating', 'body', 'licenseNumber', 'licenseClass'];
const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csv = [cols.join(','), ...out.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, csv);

console.log(`\n${out.length} contractors matched ${[...wanted].join(', ')}${statewide ? ' (statewide)' : ' in the Phoenix metro'}`);
console.log(`  skipped: ${skipped.class} other class · ${skipped.inactive} inactive · ${skipped.outOfArea} outside metro · ${skipped.noName} no name`);
console.log(`\nWrote ${outPath}`);
console.log(`\nNext:  node scripts/find-websites.mjs ${path.relative(process.cwd(), outPath)}`);
