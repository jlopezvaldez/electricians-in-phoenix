// Shared by add-listing.mjs and update-listing.mjs.

/** Command-line flag → listing field. */
export const FLAGS = {
    name: 'companyName',
    phone: 'phone',
    website: 'href',
    address: 'address',
    city: 'city',
    zip: 'zip',
    rating: 'rating',
    license: 'licenseNumber',
    class: 'licenseClass',
    about: 'body',
    email: 'userEmail',
    plan: 'plan',
    live: 'live',
};

/** `yes`/`true` → true, `no`/`false` → false. Throws on anything else. */
export function parseBool(value) {
    const v = String(value).trim().toLowerCase();
    if (['true', 'yes', 'y', '1'].includes(v)) return true;
    if (['false', 'no', 'n', '0'].includes(v)) return false;
    throw new Error(`Expected true or false, got "${value}"`);
}

/** Turn parseArgs values into a listing patch holding only the flags given. */
export function toPatch(values) {
    const patch = {};
    for (const [flag, field] of Object.entries(FLAGS)) {
        if (values[flag] === undefined) continue;
        patch[field] = field === 'live' ? parseBool(values[flag]) : values[flag];
    }
    return patch;
}

/** parseArgs `options` for every listing flag. */
export const FLAG_OPTIONS = Object.fromEntries(
    Object.keys(FLAGS).map((flag) => [flag, { type: 'string' }])
);

export function describe(r) {
    return [
        `${r.companyName} (${r.id})`,
        `  ${[r.phone || 'no phone', r.city || 'no city', r.href || 'no website'].join(' · ')}`,
        `  live: ${r.live} · plan: ${r.plan ?? (r.featured ? 'featured' : 'basic')}`,
    ].join('\n');
}

export const NEXT_STEP = 'Commit and push src/data/listings.json to publish the change.';
