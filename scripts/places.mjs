#!/usr/bin/env node
/**
 * Google Places API (New) — discovery and refresh.
 *
 *   --discover   Sweep the Phoenix metro for electricians, write a CSV you can
 *                feed straight into import-listings.mjs.
 *   --refresh    Re-pull phone / website / rating for listings already in
 *                PocketBase, matched by stored placeId.
 *
 * IMPORTANT — Places ToS: you may store `placeId` indefinitely, but names,
 * phone numbers, ratings and addresses must not be cached beyond 30 days.
 * Run --refresh on a cron (see the note at the bottom of this file) so the
 * displayed data stays inside that window.
 *
 *   node scripts/places.mjs --discover --out data/places-electricians.csv
 *   node scripts/places.mjs --refresh
 *
 * Env: GOOGLE_MAPS_API_KEY (+ POCKETBASE_* for --refresh)
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import PocketBase from 'pocketbase';
import 'dotenv/config';
import { normalizePhone, normalizeZip } from './lib/normalize.mjs';

const COLLECTION = 'electrical_companies';
const API = 'https://places.googleapis.com/v1/places:searchText';

const FIELDS = [
    'places.id',
    'places.displayName',
    'places.formattedAddress',
    'places.addressComponents',
    'places.nationalPhoneNumber',
    'places.websiteUri',
    'places.rating',
    'places.userRatingCount',
    'places.businessStatus',
].join(',');

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const opt = (f, fallback) => {
    const i = args.indexOf(f);
    return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

const KEY = process.env.GOOGLE_MAPS_API_KEY;
if (!KEY) {
    console.error('Set GOOGLE_MAPS_API_KEY in .env — get one at https://console.cloud.google.com/google/maps-apis');
    process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function textSearch(textQuery, pageToken) {
    const res = await fetch(API, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': KEY,
            'X-Goog-FieldMask': FIELDS + (pageToken ? '' : ',nextPageToken'),
        },
        body: JSON.stringify({
            textQuery,
            maxResultCount: 20,
            ...(pageToken ? { pageToken } : {}),
        }),
    });

    if (!res.ok) {
        const body = await res.text();
        throw new Error(`Places ${res.status}: ${body.slice(0, 300)}`);
    }
    return res.json();
}

function component(place, type) {
    return place.addressComponents?.find((c) => c.types?.includes(type))?.shortText ?? '';
}

function toRow(place) {
    return {
        placeId: place.id ?? '',
        companyName: place.displayName?.text ?? '',
        phone: normalizePhone(place.nationalPhoneNumber),
        website: place.websiteUri ?? '',
        address: [component(place, 'street_number'), component(place, 'route')].filter(Boolean).join(' '),
        city: component(place, 'locality'),
        zip: normalizeZip(component(place, 'postal_code') || place.formattedAddress),
        rating: place.rating ?? '',
        reviews: place.userRatingCount ?? '',
        status: place.businessStatus ?? '',
    };
}

// -------------------------------------------------------------------------
if (has('--discover')) {
    // Text Search caps out around 60 results per query, so we vary the query
    // by city and by phrasing to widen the net.
    const cities = [
        'Phoenix', 'Mesa', 'Chandler', 'Scottsdale', 'Glendale', 'Gilbert',
        'Tempe', 'Peoria', 'Surprise', 'Goodyear', 'Buckeye', 'Avondale',
        'Queen Creek', 'Apache Junction', 'Fountain Hills', 'Paradise Valley',
        'Litchfield Park', 'El Mirage', 'Sun City', 'Sun City West', 'Anthem',
        'Cave Creek', 'Laveen', 'Tolleson', 'Wickenburg', 'San Tan Valley',
    ];
    const phrasings = ['electrician', 'electrical contractor', 'emergency electrician'];

    const byId = new Map();
    let requests = 0;

    for (const city of cities) {
        for (const phrasing of phrasings) {
            const query = `${phrasing} in ${city}, AZ`;
            let token;
            for (let page = 0; page < 3; page++) {
                try {
                    const data = await textSearch(query, token);
                    requests++;
                    for (const place of data.places ?? []) {
                        if (place.businessStatus && place.businessStatus !== 'OPERATIONAL') continue;
                        if (!byId.has(place.id)) byId.set(place.id, toRow(place));
                    }
                    token = data.nextPageToken;
                    if (!token) break;
                    await sleep(1200); // page tokens need a moment to become valid
                } catch (e) {
                    console.error(`  ✗ ${query}: ${e.message}`);
                    break;
                }
            }
            process.stdout.write(`\r  ${byId.size} unique places · ${requests} requests`);
        }
    }

    const rows = [...byId.values()].filter((r) => r.companyName && r.phone);
    const header = ['companyName', 'phone', 'website', 'address', 'city', 'zip', 'rating', 'reviews', 'placeId'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [header.join(','), ...rows.map((r) => header.map((h) => esc(r[h])).join(','))].join('\n');

    const out = path.resolve(opt('--out', 'data/places-electricians.csv'));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, csv);

    console.log(`\n\n${byId.size} unique places found, ${rows.length} with a usable phone number.`);
    console.log(`Wrote ${out}`);
    console.log(`\nNext:  node scripts/import-listings.mjs ${path.relative(process.cwd(), out)} --dry-run`);
    process.exit(0);
}

// -------------------------------------------------------------------------
if (has('--refresh')) {
    const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');
    pb.autoCancellation(false);

    const { POCKETBASE_ADMIN_EMAIL: email, POCKETBASE_ADMIN_PASSWORD: password } = process.env;
    await pb.admins.authWithPassword(email, password);

    const records = await pb.collection(COLLECTION).getFullList({ batch: 500 });
    const collection = await pb.collections.getOne(COLLECTION);
    const fields = new Set(collection.schema.map((f) => f.name));

    let updated = 0, missed = 0;

    for (const record of records) {
        // Match on the stored placeId where we have one, otherwise by name+city.
        const query = record.placeId
            ? null
            : `${record.companyName} ${record.address ?? ''} ${record.city ?? ''} AZ`;

        try {
            const data = await textSearch(query ?? `${record.companyName} ${record.city ?? ''} AZ`);
            const place = (data.places ?? [])[0];
            if (!place) { missed++; continue; }

            const fresh = toRow(place);
            const patch = {};
            // electrical_companies stores everything as text, so rating is a
            // string here, not a number.
            if (fresh.phone) patch.phone = fresh.phone;
            if (fresh.website && fields.has('href')) patch.href = fresh.website;
            if (fresh.rating && fields.has('rating')) patch.rating = Number(fresh.rating).toFixed(1);
            if (fields.has('placeId')) patch.placeId = fresh.placeId;
            if (fields.has('placesRefreshedAt')) patch.placesRefreshedAt = new Date().toISOString();
            if (Object.keys(patch).length === 0) { missed++; continue; }

            await pb.collection(COLLECTION).update(record.id, patch);
            updated++;
            process.stdout.write(`\r  refreshed ${updated}/${records.length}`);
            await sleep(120);
        } catch (e) {
            missed++;
            console.error(`\n  ✗ ${record.companyName}: ${e.message}`);
        }
    }

    console.log(`\n\nRefreshed ${updated}, could not match ${missed}.`);
    console.log('Re-run within 30 days to stay inside the Places caching window.');
    process.exit(0);
}

console.error('Pick a mode: --discover or --refresh');
process.exit(1);
