#!/usr/bin/env node
/**
 * Check listings for bad data and broken websites. Read-only: it never edits
 * listings.json.
 *
 *   node scripts/verify-listings.mjs                    # every live listing
 *   node scripts/verify-listings.mjs --all              # unpublished ones too
 *   node scripts/verify-listings.mjs --no-http          # data checks only
 *   node scripts/verify-listings.mjs --file data/x.json --out data/x-report.json
 *
 * Data checks (exit code 1 if a live listing fails): phone format, metro city
 * and ZIP, address not repeating the city, URL form, duplicates, leaked emails.
 *
 * Each website gets one of these results:
 *   ok       answered 2xx, and the page names the company and places it in Arizona
 *   unclear  answered 2xx, but the page doesn't show both (often a JS-only site)
 *   blocked  the server is up but refuses scripts (401/403/406/429, bot checks)
 *   timeout  no answer in time, from fetch or curl
 *   error    the server answered 5xx
 *   parked   for sale, placeholder, or a suspended account
 *   dead     no DNS, connection refused, bad certificate, or 404/410
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { METRO_CITIES, normalizePhone, normalizeUrl } from './lib/normalize.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const execFileAsync = promisify(execFile);
const CONCURRENCY = 18;
const TIMEOUT_MS = 7000;
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const PHONE = /^\(\d{3}\) \d{3}-\d{4}$/;
const METRO_ZIP = /^85[0-3]\d{2}$/;
const LOCAL_AREA_CODES = new Set(['602', '480', '623', '520', '928']);

const PARKED = /(domain (name )?(is |may be )?(for sale|parked|parking)|buy this domain|hugedomains|sedoparking|parkingcrew|this (site|account|website) (has been|is) (suspended|disabled|no longer)|account suspended|default web site page|apache2 (ubuntu|debian) default|website (is )?coming soon|site not found|future home of|launching soon|expired domain|lander\b.{0,40}godaddy)/i;
const PARKED_HOSTS = /(hugedomains|dan\.com|afternic|sedo\.com|godaddy\.com|atom\.com|squadhelp|parkingcrew|bodis)/i;
const BOT_CHECK = /(just a moment\.\.\.|attention required! \| cloudflare|verify you are human|sgcaptcha|checking your browser)/i;

const GENERIC = new Set(['electric', 'electrical', 'electrician', 'electricians', 'llc', 'inc', 'co', 'corp',
    'corporation', 'company', 'services', 'service', 'contracting', 'the', 'and', 'az', 'arizona', 'phoenix',
    'group', 'technologies', 'lighting', 'residential', 'valley', 'home', 'power', 'energy']);

export const nameKey = (v) => String(v ?? '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\b(llc|inc|corp|corporation|co|company|ltd)\b/g, ' ')
    .replace(/\s/g, '');

export const domainKey = (v) => {
    try { return new URL(v).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
};

/** Problems with the record itself, no network needed. */
export function dataIssues(r) {
    const issues = [];
    const city = String(r.city ?? '');
    if (!r.companyName?.trim()) issues.push('no company name');
    if (r.phone && !PHONE.test(r.phone)) issues.push(`phone format: ${r.phone}`);
    if (!METRO_CITIES.has(city.toLowerCase())) issues.push(`city not in metro: "${city}"`);
    if (r.zip && !METRO_ZIP.test(r.zip)) issues.push(`zip not in metro: ${r.zip}`);
    if (r.address && (/\bAZ\b\s*\d{0,5}\s*$/.test(r.address) || !/\d/.test(r.address) || /^\d+$/.test(r.address))) {
        issues.push(`address should be the street line only: "${r.address}"`);
    }
    if (r.href && normalizeUrl(r.href) !== r.href) issues.push(`website not normalized: ${r.href}`);
    if (r.userEmail) issues.push('private userEmail must not be in this file');
    if (!r.phone && !r.href) issues.push('no phone and no website');
    return issues;
}

/** Same phone, website domain, or name on more than one listing. */
export function duplicates(records) {
    const seen = new Map();
    for (const r of records) {
        const keys = [
            `id ${r.id}`,
            r.phone && `phone ${normalizePhone(r.phone)}`,
            r.href && `website ${domainKey(r.href)}`,
            `name ${nameKey(r.companyName)}`,
        ].filter(Boolean);
        for (const k of keys) seen.set(k, [...(seen.get(k) ?? []), r.companyName]);
    }
    return [...seen].filter(([, names]) => names.length > 1).map(([key, names]) => `${key}: ${names.join(' / ')}`);
}

async function get(url) {
    const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,*/*;q=0.8', 'Accept-Language': 'en-US,en;q=0.9' },
    });
    const html = (await res.text()).slice(0, 1_500_000);
    return { status: res.status, url: res.url, html };
}

/**
 * Same request through curl. Some hosts (GoDaddy, Cloudflare) reset Node's
 * fetch by TLS fingerprint while serving browsers and curl normally, which
 * would otherwise be misread as a dead site.
 */
async function getWithCurl(url) {
    const { stdout } = await execFileAsync('curl', [
        '-sL', '--compressed', '--proto', '=http,https', '--proto-redir', '=http,https',
        '-m', String(TIMEOUT_MS / 1000), '-w', '\n%{http_code} %{url_effective}', '--', url,
    ], { maxBuffer: 30_000_000 });
    const cut = stdout.lastIndexOf('\n');
    const [status, finalUrl] = stdout.slice(cut + 1).split(' ');
    return { status: Number(status), url: finalUrl, html: stdout.slice(0, cut).slice(0, 1_500_000) };
}

const reason = (e) => (e.name === 'TimeoutError' ? 'timeout' : e.cause?.code ?? e.cause?.message ?? e.message);

/** Try the URL, then https/http and www variants, so a stale scheme isn't "dead". */
async function fetchSite(href) {
    const u = new URL(href);
    const bare = u.hostname.replace(/^www\./, '');
    const rest = u.pathname + u.search;
    const tries = [...new Set([
        `https://${u.hostname}${rest}`,
        `https://${u.hostname === bare ? `www.${bare}` : bare}${rest}`,
        `http://${u.hostname}${rest}`,
    ])];
    const errors = [];
    let last = null;
    for (const url of tries) {
        try {
            const page = await get(url);
            if (page.status < 400) return { ...page, tried: url };
            last ??= { ...page, tried: url };
        } catch (e) {
            errors.push(reason(e));
        }
    }
    // No point retrying a name that doesn't resolve.
    if (last || errors.some((e) => e !== 'ENOTFOUND')) {
        for (const url of tries) {
            try {
                const page = await getWithCurl(url);
                if (page.status > 0 && page.status < 400) return { ...page, tried: url };
            } catch { /* fall through to the fetch result */ }
        }
    }
    return last ?? { status: 0, error: [...new Set(errors)].join(', '), timedOut: errors.includes('timeout') };
}

const visibleText = (html) => html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&#8217;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');

/** Phone numbers the company publishes, most-repeated first. tel: links count triple. */
export function phonesIn(html) {
    const counts = new Map();
    const add = (raw, weight) => {
        const p = normalizePhone(raw);
        if (p && /^\([2-9]\d\d\) [2-9]/.test(p)) counts.set(p, (counts.get(p) ?? 0) + weight);
    };
    for (const m of html.matchAll(/href=["']tel:([^"']+)/gi)) add(decodeURIComponent(m[1].replace(/%(?![0-9a-f]{2})/gi, '')), 3);
    for (const m of html.matchAll(/"telephone"\s*:\s*"([^"]+)"/gi)) add(m[1], 3);
    for (const m of visibleText(html).matchAll(/(?<!\d)(?:\+?1[\s.-]?)?(?:\([2-9]\d{2}\)[\s.-]{0,2}|[2-9]\d{2}[\s.-]{1,2})\d{3}[\s.-]\d{4}(?!\d)/g)) add(m[0], 1);
    return [...counts].sort((a, b) => b[1] - a[1]).map(([phone, weight]) => ({
        phone, weight, local: LOCAL_AREA_CODES.has(phone.slice(1, 4)),
    }));
}

function identity(record, html) {
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim();
    const meta = [...html.matchAll(/<meta[^>]+content=["']([^"']*)["']/gi)].map((m) => m[1]).join(' ');
    const text = `${title} ${meta} ${visibleText(html)}`.toLowerCase();
    const squashed = text.replace(/&/g, ' and ').replace(/[^a-z0-9]/g, '');
    const words = String(record.companyName).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
        .filter((w) => w.length > 2 && !GENERIC.has(w));
    const name = squashed.includes(nameKey(record.companyName))
        || (words.length > 0 && words.every((w) => text.includes(w)));
    return {
        title: title.slice(0, 120),
        name,
        // A bare "480" or a font named "az" proves nothing; a metro phone number does.
        arizona: /\barizona\b|\bphoenix\b|, ?az\b|\baz \d{5}/.test(text)
            || phonesIn(html).some((p) => /^\((602|480|623)\)/.test(p.phone)),
        electrical: /electric/.test(text),
        license: Boolean(record.licenseNumber) && squashed.includes(String(record.licenseNumber).replace(/^0+/, '')),
        rocOnSite: [...new Set([...visibleText(html).matchAll(/\bROC\s*(?:#|no\.?|number|license|lic\.?|:|-|\s)*\s*([0-9]{5,6})\b/gi)].map((m) => m[1]))],
        textLength: visibleText(html).length,
    };
}

export async function checkSite(record) {
    const page = await fetchSite(record.href);

    const out = { http: page.status, finalUrl: page.url ?? '', tried: page.tried ?? '', error: page.error ?? '' };
    if (page.status === 0) return { ...out, result: page.timedOut ? 'timeout' : 'dead' };

    const id = identity(record, page.html);
    const phones = phonesIn(page.html);
    const text = visibleText(page.html);
    Object.assign(out, id, { phones: phones.slice(0, 6) });

    if ([401, 403, 406, 429].includes(page.status) || BOT_CHECK.test(id.title) || (page.html.length < 6000 && BOT_CHECK.test(page.html))) return { ...out, result: 'blocked' };
    if (page.status >= 500) return { ...out, result: 'error' };
    if (page.status >= 400) return { ...out, result: 'dead' };
    if (PARKED_HOSTS.test(new URL(page.url).hostname) || (text.length < 400 && /this domain is coming soon|we.{0,8}re under construction/i.test(text)) || (text.length < 3000 && PARKED.test(`${id.title} ${text}`))) return { ...out, result: 'parked' };

    // The homepage often leaves the number to the contact page.
    if (!phones.some((p) => p.local)) {
        const link = [...page.html.matchAll(/href=["']([^"'#]*contact[^"'#]*)["']/gi)].map((m) => m[1])[0];
        if (link && !/^(mailto|tel):/i.test(link)) {
            try {
                const contact = await get(new URL(link, page.url).href);
                if (contact.status < 400) {
                    out.phones = phonesIn(contact.html).slice(0, 6);
                    out.phonesFrom = contact.url;
                    out.arizona ||= identity(record, contact.html).arizona;
                }
            } catch { /* keep what the homepage gave us */ }
        }
    }
    return { ...out, result: out.name && out.arizona && out.electrical ? 'ok' : 'unclear' };
}

export async function mapPool(items, size, fn) {
    const results = new Array(items.length);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
        while (next < items.length) {
            const i = next++;
            results[i] = await fn(items[i]);
        }
    }));
    return results;
}

async function main() {
    const args = process.argv.slice(2);
    const opt = (flag, fallback) => { const i = args.indexOf(flag); return i !== -1 && args[i + 1] ? args[i + 1] : fallback; };
    const file = path.resolve(opt('--file', path.join(ROOT, 'src/data/listings.json')));
    const outFile = path.resolve(opt('--out', path.join(ROOT, 'data/verify-report.json')));

    const records = JSON.parse(fs.readFileSync(file, 'utf8'));
    const checked = args.includes('--all') ? records : records.filter((r) => r.live === true);
    console.log(`Checking ${checked.length} of ${records.length} listings in ${path.relative(process.cwd(), file)}`);

    let bad = 0;
    for (const r of checked) {
        const issues = dataIssues(r);
        if (issues.length) { bad++; console.log(`  ✗ ${r.companyName} (${r.id}): ${issues.join('; ')}`); }
    }
    const dupes = duplicates(checked);
    for (const d of dupes) console.log(`  ✗ duplicate ${d}`);
    console.log(`Data: ${checked.length - bad} clean, ${bad} with problems, ${dupes.length} duplicate keys`);

    if (!args.includes('--no-http')) {
        const withSite = checked.filter((r) => r.href);
        const started = Date.now();
        const results = await mapPool(withSite, CONCURRENCY, async (r) => ({
            id: r.id, companyName: r.companyName, href: r.href, phone: r.phone, licenseNumber: r.licenseNumber,
            ...(await checkSite(r).catch((e) => ({ result: 'dead', http: 0, error: e.message }))),
        }));
        const tally = {};
        for (const r of results) tally[r.result] = (tally[r.result] ?? 0) + 1;
        fs.mkdirSync(path.dirname(outFile), { recursive: true });
        fs.writeFileSync(outFile, `${JSON.stringify(results, null, 2)}\n`);

        console.log(`\nWebsites: ${results.length} checked in ${Math.round((Date.now() - started) / 1000)}s`, tally);
        for (const r of results.filter((x) => x.result !== 'ok')) {
            console.log(`  ${r.result.padEnd(8)} ${r.companyName}: ${r.href} [${r.http || r.error}] ${r.title ?? ''}`);
        }
        console.log(`Report: ${path.relative(process.cwd(), outFile)}`);
    }
    if (bad || dupes.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
