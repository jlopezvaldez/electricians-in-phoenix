#!/usr/bin/env node
/**
 * Fill the `href` column by guessing likely domains for each company and
 * verifying them. No API key and no scraping of a search engine: we generate
 * candidate domains from the business name, drop the ones that don't resolve
 * in DNS, then fetch the survivors and check the page actually belongs to that
 * business (name tokens + Arizona signals, minus parked-domain markers).
 *
 *   node scripts/find-websites.mjs data/roc-r-11.csv
 *   node scripts/find-websites.mjs data/roc-r-11.csv --out data/roc-r-11-sites.csv
 *   node scripts/find-websites.mjs data/roc-r-11.csv --limit 40 --verbose
 *
 * Conservative by design — a wrong website on a listing is worse than none.
 */
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import process from 'node:process';
import { parseCsv, mapHeaders } from './lib/normalize.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const opt = (f, d) => { const i = args.indexOf(f); return i !== -1 && args[i + 1] ? args[i + 1] : d; };
const verbose = args.includes('--verbose');
const limit = parseInt(opt('--limit', '0'), 10);
const CONCURRENCY = parseInt(opt('--concurrency', '8'), 10);
const MIN_SCORE = parseInt(opt('--min-score', '7'), 10);

if (!file) {
    console.error('Usage: node scripts/find-websites.mjs <file.csv> [--out file.csv] [--limit N] [--verbose]');
    process.exit(1);
}

const outPath = path.resolve(opt('--out', file.replace(/\.csv$/, '-sites.csv')));

const rows = parseCsv(fs.readFileSync(path.resolve(file), 'utf8'));
const header = rows[0];
const cols = mapHeaders(header);
const records = rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
const work = limit ? records.slice(0, limit) : records;

const STOP = new Set(['electric', 'electrical', 'electrics', 'llc', 'inc', 'co', 'company',
    'services', 'service', 'contracting', 'contractors', 'contractor', 'the', 'and',
    'of', 'az', 'arizona', 'ltd', 'lc', 'plus', 'group', 'enterprises']);

const PARKED = /(domain (is )?(for sale|parking)|buy this domain|this domain (is|may be) for sale|godaddy\.com\/domainsearch|hugedomains|sedoparking|namecheap parking|under construction|coming soon|default web site page|apache2 (ubuntu|debian) default)/i;

const AREA_CODES = /\b(602|480|623|928|520)\b/;

/** Candidate domains, most-likely first. */
function candidates(name, city) {
    const clean = String(name).toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9 ]/g, ' ')
        .replace(/\b(llc|inc|lc|ltd|co|company|corporation|corp)\b/g, ' ')
        .replace(/\s+/g, ' ').trim();

    const words = clean.split(' ').filter(Boolean);
    if (!words.length) return [];

    const compact = words.join('');
    if (compact.length < 4 || compact.length > 30) return [];

    const hasElectric = /electric/.test(compact);
    const core = words.filter((w) => !STOP.has(w)).join('');

    const bases = new Set([compact]);
    if (!hasElectric && core) bases.add(core + 'electric');
    // Deliberately NOT adding the bare `core` (the name minus "electric"):
    // "Benjamin Electric" would generate benjamin.com, which belongs to a
    // Phoenix real estate agency and passes every content check.
    bases.add(compact + 'az');
    if (hasElectric) bases.add(compact + 'phoenix');
    if (city) bases.add(compact + String(city).toLowerCase().replace(/[^a-z]/g, ''));

    const out = [];
    for (const base of bases) {
        if (base.length < 4 || base.length > 32) continue;
        out.push(`${base}.com`, `${base}.net`);
    }
    return [...new Set(out)].slice(0, 12);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Health counters — a resolver that starts rate-limiting mid-run used to make
// this script report a confidently wrong number instead of failing.
const dnsHealth = { queries: 0, transient: 0, consecutiveDead: 0, maxConsecutiveDead: 0 };

/** ENOTFOUND/ENODATA are real answers. Everything else is the network lying. */
const DEFINITIVE = new Set(['ENOTFOUND', 'ENODATA']);

async function lookup(fn, domain) {
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            dnsHealth.queries++;
            await fn(domain);
            return 'yes';
        } catch (e) {
            if (DEFINITIVE.has(e.code)) return 'no';
            // SERVFAIL / ETIMEOUT / EREFUSED / EAI_AGAIN — resolver is
            // struggling, not answering. Back off and ask again.
            dnsHealth.transient++;
            await sleep(300 * (attempt + 1));
        }
    }
    return 'unknown';
}

async function resolves(domain) {
    if (await lookup(dns.resolve4, domain) === 'yes') return true;
    return await lookup(dns.resolve6, domain) === 'yes';
}

async function fetchText(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
        const res = await fetch(url, {
            signal: ctrl.signal,
            redirect: 'follow',
            headers: { 'User-Agent': 'ElectriciansInPhoenix-DirectoryBot/1.0 (+https://electriciansinphoenix.com)' },
        });
        if (!res.ok) return null;
        const type = res.headers.get('content-type') ?? '';
        if (!type.includes('html')) return null;
        const body = (await res.text()).slice(0, 200_000);
        return { url: res.url, body };
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

/** Score how strongly a page looks like it belongs to this company. */
function score(page, record) {
    const text = page.body.replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();

    if (PARKED.test(text) || text.length < 200) return 0;

    const name = String(record.companyName).toLowerCase();
    const tokens = name.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
        .filter((w) => w.length > 3 && !STOP.has(w));

    // Drop the legal suffix before matching — websites almost never carry it,
    // and for a name like "24/7 Electric LLC" it is the only thing standing
    // between a perfect match and no evidence at all.
    const compactName = name
        .replace(/\b(llc|l\.l\.c|inc|lc|ltd|co|company|corp|corporation)\b/g, '')
        .replace(/[^a-z0-9]/g, '');
    const compactMatch = compactName.length > 5 &&
        text.replace(/[^a-z0-9]/g, '').includes(compactName);
    const tokenHits = tokens.filter((t) => text.includes(t));

    const cityHit = Boolean(record.city) && text.includes(String(record.city).toLowerCase());
    const zipHit = Boolean(record.zip) && text.includes(record.zip);
    const areaHit = AREA_CODES.test(text);
    const arizonaHit = /\barizona\b/.test(text);

    // Hard gate 1 — the page must place the business in Arizona. A national
    // "Aaron Electric" with no location is exactly the false positive this
    // catches: the name matches perfectly and it's still the wrong company.
    if (!(arizonaHit || areaHit || cityHit || zipHit)) return 0;

    // Hard gate 2 — and it must actually carry the business name.
    if (!compactMatch && tokenHits.length === 0) return 0;

    // Hard gate 3 — an electrical contractor's own site says "electric"
    // somewhere. This is what separates a real match from a same-name
    // business in another industry.
    if (!/electric/.test(text)) return 0;

    let s = 0;
    if (compactMatch) s += 4;
    s += tokenHits.length * 2;
    if (/electric/.test(text)) s += 1;
    if (arizonaHit || /\baz\b/.test(text)) s += 2;
    if (cityHit) s += 2;
    if (areaHit) s += 2;
    if (zipHit) s += 3;

    // Wrong-state signals
    if (/\b(california|texas|florida|colorado|nevada|new york)\b/.test(text) && !arizonaHit) s -= 3;

    return s;
}

async function findFor(record) {
    const list = candidates(record.companyName, record.city);
    if (!list.length) return null;

    const live = [];
    await Promise.all(list.map(async (d) => { if (await resolves(d)) live.push(d); }));

    if (!live.length) {
        dnsHealth.consecutiveDead++;
        dnsHealth.maxConsecutiveDead = Math.max(dnsHealth.maxConsecutiveDead, dnsHealth.consecutiveDead);
        if (dnsHealth.consecutiveDead === 60) {
            console.warn('\n\n  ⚠  60 companies in a row resolved nothing. The DNS resolver is very likely\n     rate-limiting this run — results from here on will be undercounted.\n     Stop, wait a few minutes, and re-run with --concurrency 4.\n');
        }
        return null;
    }
    dnsHealth.consecutiveDead = 0;

    let best = null;
    for (const domain of live) {
        for (const scheme of ['https://', 'http://']) {
            const page = await fetchText(scheme + domain);
            if (!page) continue;
            const s = score(page, record);
            if (verbose) console.log(`      ${domain} → score ${s}`);
            if (s >= MIN_SCORE && (!best || s > best.score)) {
                best = { url: page.url.replace(/\/$/, ''), score: s, domain };
            }
            break; // https answered (or both failed) — don't retry the same host
        }
    }
    return best;
}

// ---- run ---------------------------------------------------------------
console.log(`\nChecking ${work.length} companies (concurrency ${CONCURRENCY}, min score ${MIN_SCORE})\n`);

let done = 0, found = 0;
const results = new Map();
const queue = [...work.entries()];

async function worker() {
    while (queue.length) {
        const [i, record] = queue.shift();
        if (verbose) console.log(`  ${record.companyName}`);
        try {
            const hit = await findFor(record);
            if (hit) { results.set(i, hit); found++; }
        } catch { /* keep going */ }
        done++;
        if (!verbose && done % 10 === 0) {
            process.stdout.write(`\r  ${done}/${work.length} checked · ${found} sites found`);
        }
    }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

// ---- write -------------------------------------------------------------
const hrefIdx = header.indexOf('href');
const outRows = work.map((record, i) => {
    const hit = results.get(i);
    const row = header.map((h) => record[h] ?? '');
    if (hit && hrefIdx !== -1) row[hrefIdx] = hit.url;
    return row;
});

const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
fs.writeFileSync(outPath, [header.join(','), ...outRows.map((r) => r.map(esc).join(','))].join('\n'));

const transientRate = dnsHealth.queries ? dnsHealth.transient / dnsHealth.queries : 0;
const degraded = dnsHealth.maxConsecutiveDead >= 60 || transientRate > 0.2;

console.log(`\n\nFound ${found} websites for ${work.length} companies (${(found / work.length * 100).toFixed(1)}%).`);
console.log(`DNS: ${dnsHealth.queries} queries, ${dnsHealth.transient} transient failures (${(transientRate * 100).toFixed(1)}%), longest dead streak ${dnsHealth.maxConsecutiveDead}.`);
if (degraded) {
    console.log('\n⚠  THIS RUN IS DEGRADED — the resolver stopped answering partway through.');
    console.log('   Treat the number above as a floor, not a result. Wait a few minutes,');
    console.log('   then re-run with --concurrency 4.');
}
console.log(`Wrote ${outPath}`);
console.log('\nSample matches:');
[...results.entries()].slice(0, 12).forEach(([i, hit]) => {
    console.log(`  ${work[i].companyName.padEnd(34).slice(0, 34)} → ${hit.url}  (score ${hit.score})`);
});
console.log(`\nNext:  node scripts/import-listings.mjs ${path.relative(process.cwd(), outPath)} --allow-no-phone --dry-run`);
