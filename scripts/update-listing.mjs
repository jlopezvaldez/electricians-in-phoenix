#!/usr/bin/env node
/**
 * Find or change a listing in src/data/listings.json.
 *
 *   npm run listings:update -- gideon                      # just show it
 *   npm run listings:update -- gideon --live true          # approve
 *   npm run listings:update -- gideon --live false         # take down
 *   npm run listings:update -- gideon --plan featured      # basic | featured | sponsor
 *   npm run listings:update -- no1y4yn824qbocb --phone 4805550100
 *
 * The first argument is an id or any part of the company name. A name has to
 * match exactly one listing before anything is changed.
 */
import process from 'node:process';
import { parseArgs } from 'node:util';
import { FLAGS, FLAG_OPTIONS, NEXT_STEP, describe, toPatch } from './lib/cli.mjs';
import { loadListings, updateListing } from './lib/store.mjs';

try {
    const { values, positionals } = parseArgs({ options: FLAG_OPTIONS, allowPositionals: true });
    const query = positionals.join(' ').trim();
    if (!query) {
        throw new Error(`Usage: npm run listings:update -- <id or name> [${Object.keys(FLAGS).map((f) => `--${f}`).join(' ')}]`);
    }

    const records = loadListings();
    const exact = records.find((r) => r.id === query);
    const found = exact
        ? [exact]
        : records.filter((r) => r.companyName.toLowerCase().includes(query.toLowerCase()));
    if (found.length === 0) throw new Error(`No listing matches "${query}"`);

    const patch = toPatch(values);
    if (Object.keys(patch).length === 0) {
        console.log(found.slice(0, 25).map(describe).join('\n'));
        if (found.length > 25) console.log(`…and ${found.length - 25} more`);
    } else if (found.length > 1) {
        console.error(found.slice(0, 25).map(describe).join('\n'));
        throw new Error(`${found.length} listings match "${query}". Use the id of the one you mean.`);
    } else {
        console.log(`Updated ${describe(updateListing(found[0].id, patch))}\n\n${NEXT_STEP}`);
    }
} catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
}
