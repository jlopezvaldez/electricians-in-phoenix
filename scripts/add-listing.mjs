#!/usr/bin/env node
/**
 * Add one listing to src/data/listings.json.
 *
 *   npm run listings:add                 # asks for each field
 *   npm run listings:add -- --name "Sunstate Electric" --phone 6025550142 \
 *       --city Phoenix --zip 85004 --website sunstate.com --plan featured --live true
 *
 * Unpublished unless you answer yes to "Publish now?" or pass --live true.
 * Stops on a likely duplicate; pass --force to add it anyway.
 */
import process from 'node:process';
import readline from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { FLAGS, FLAG_OPTIONS, NEXT_STEP, describe, parseBool, toPatch } from './lib/cli.mjs';
import { addListings, cleanFields, findDuplicates } from './lib/store.mjs';

const QUESTIONS = [
    ['name', 'Company name (required)'],
    ['phone', 'Phone'],
    ['website', 'Website'],
    ['address', 'Street address'],
    ['city', 'City', 'Phoenix'],
    ['zip', 'ZIP code'],
    ['license', 'AZ ROC license number'],
    ['class', 'License class (R-11, C-11, CR-11)'],
    ['rating', 'Rating, up to 5'],
    ['about', 'Short description'],
    ['email', 'Contact email (kept private)'],
    ['plan', 'Plan: basic, featured or sponsor', 'basic'],
    ['live', 'Publish now? yes/no', 'no'],
];

async function ask() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.on('SIGINT', () => { console.log('\nCancelled, nothing was added.'); process.exit(130); });

    const record = {};
    console.log('Press Enter to skip a field or accept the default.\n');
    for (const [flag, label, fallback = ''] of QUESTIONS) {
        for (;;) {
            const answer = (await rl.question(`${label}${fallback ? ` [${fallback}]` : ''}: `)).trim() || fallback;
            try {
                const field = FLAGS[flag];
                const value = field === 'live' ? parseBool(answer) : answer;
                Object.assign(record, cleanFields({ [field]: value }));
                break;
            } catch (e) {
                console.log(`  ${e.message}`);
            }
        }
    }
    rl.close();
    return record;
}

try {
    const { values } = parseArgs({ options: { ...FLAG_OPTIONS, force: { type: 'boolean' } } });
    const { force, ...flags } = values;

    let record;
    if (Object.keys(flags).length > 0) record = cleanFields({ plan: 'basic', ...toPatch(flags) });
    else if (process.stdin.isTTY) record = await ask();
    else throw new Error('Pass at least --name when not running in a terminal.');

    const twins = record.companyName ? findDuplicates(record) : [];
    if (twins.length && !force) {
        console.error('\nThis looks like a listing you already have:\n');
        for (const t of twins) console.error(describe(t));
        console.error(`\nNothing was added. To change the existing one: npm run listings:update -- ${twins[0].id} --live true`);
        console.error('To add it anyway, re-run with the flags plus --force.');
        process.exit(1);
    }

    const [added] = addListings([record]);
    console.log(`\nAdded ${describe(added)}\n\n${NEXT_STEP}`);
} catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
}
