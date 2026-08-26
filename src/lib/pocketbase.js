import PocketBase from 'pocketbase'

export const pb = new PocketBase(import.meta.env.POCKETBASE_URL ||
    process.env.POCKETBASE_URL)

pb.autoCancellation(false);

const COLLECTION = 'electrical_companies';

/** Paid placement first, then alphabetical. */
const FEATURED_SORT = '-featured,+companyName';
/** Used if the `featured` field hasn't been added to the collection yet. */
const FALLBACK_SORT = '+companyName';

const EMPTY = { items: [], totalItems: 0, totalPages: 0, page: 1 };

/**
 * Search filter.
 *
 * The `live = true` gate is parenthesised against the OR branches — without
 * the parens the `||` arms match unpublished records too.
 *
 * `pb.filter()` binds `{:q}` as a real parameter so a quote in the query
 * can't break out of the filter string.
 */
function buildFilter(q) {
    if (!q) return 'live = true';

    return pb.filter(
        'live = true && (companyName ~ {:q} || city ~ {:q} || zip ~ {:q} || address ~ {:q} || rating ~ {:q})',
        { q }
    );
}

async function fetchList({ filter, sort, page, limit }) {
    try {
        return await pb.collection(COLLECTION).getList(page, limit, { filter, sort });
    } catch (e) {
        // A sort on a field the collection doesn't have yet is a 400 — retry
        // once on the plain alphabetical sort so the page still renders.
        if (sort !== FALLBACK_SORT) {
            try {
                return await pb.collection(COLLECTION).getList(page, limit, {
                    filter,
                    sort: FALLBACK_SORT,
                });
            } catch (retryError) {
                console.error('[pocketbase] list failed:', retryError?.response ?? retryError);
                return null;
            }
        }
        console.error('[pocketbase] list failed:', e?.response ?? e);
        return null;
    }
}

/**
 * A page of published electricians.
 * Returns `{ items, totalItems, totalPages, page }` — never undefined, so
 * callers can render an empty state instead of a blank grid.
 */
export async function getElectricians({ q = '', limit = 24, page = 1 } = {}) {
    const result = await fetchList({
        filter: buildFilter(q),
        sort: FEATURED_SORT,
        page,
        limit,
    });

    if (!result) return { ...EMPTY, page };

    return {
        items: result.items,
        totalItems: result.totalItems,
        totalPages: result.totalPages,
        page: result.page,
    };
}

/**
 * The paid featured listings, rendered above the directory.
 * Returns [] when the `featured` field doesn't exist yet.
 */
export async function getFeatured({ limit = 1 } = {}) {
    try {
        const result = await pb.collection(COLLECTION).getList(1, limit, {
            filter: 'live = true && featured = true',
            sort: FALLBACK_SORT,
        });
        return result.items;
    } catch (e) {
        return [];
    }
}

/** A single listing, for the profile page. Returns null when not found. */
export async function getElectricianById(id) {
    if (!id) return null;

    try {
        const record = await pb.collection(COLLECTION).getOne(id);
        return record?.live ? record : null;
    } catch (e) {
        return null;
    }
}

export async function createElectricians({ companyName, href, phone, address, city, zip, userEmail }) {
    let newCompany

    try {
        newCompany = await pb.collection(COLLECTION).create({
            companyName,
            href,
            phone,
            address,
            city,
            zip,
            userEmail
        })
    }
    catch (e) {
        console.error('[pocketbase] create failed:', e?.response ?? e)
    }

    return newCompany;
}
