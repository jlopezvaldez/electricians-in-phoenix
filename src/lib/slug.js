// PocketBase record ids are always 15 characters of [a-z0-9].
const ID_PATTERN = /-([a-z0-9]{15})$/;

function slugify(value) {
    return String(value ?? '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
}

/**
 * Build the profile URL segment for a company: `sunstate-electric-a1b2c3d4e5f6g7h`.
 * The name is there for humans and search engines; the trailing id is what we
 * actually look up, so renaming a company never breaks the lookup.
 */
export function toSlug(company) {
    const name = slugify(company?.companyName);
    return name ? `${name}-${company.id}` : company.id;
}

export function profileUrl(company) {
    return `/electrician/${toSlug(company)}`;
}

/** Pull the record id back out of a slug. Returns null if there isn't one. */
export function idFromSlug(slug) {
    const match = ID_PATTERN.exec(String(slug ?? ''));
    return match ? match[1] : null;
}
