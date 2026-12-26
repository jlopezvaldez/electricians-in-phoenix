import { profileUrl } from '@lib/slug';

/**
 * Build a paginated directory URL. Page 1 is the bare route; `q` rides along
 * on either. Keep this the single source of truth so the crawlable <a> hrefs,
 * rel=prev/next, and canonical all agree.
 */
export function pageUrl(basePath, { q = '', page = 1 } = {}) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (page > 1) params.set('page', String(page));
  const s = params.toString();
  return s ? `${basePath}?${s}` : basePath;
}

/** rel=prev / rel=next hrefs for a page in a series, or undefined at the ends. */
export function seriesLinks(basePath, { q = '', page = 1, totalPages = 1 } = {}) {
  return {
    prev: page > 1 ? pageUrl(basePath, { q, page: page - 1 }) : undefined,
    next: page < totalPages ? pageUrl(basePath, { q, page: page + 1 }) : undefined,
  };
}

/**
 * schema.org ItemList for a page of listings. Positions are absolute across the
 * series (page 2 starts at 25) so Google sees one ordered list, not many.
 */
export function itemListJsonLd(
  items,
  { origin = '', name = '', page = 1, limit = 24 } = {}
) {
  const offset = (page - 1) * limit;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement: items.map((company, i) => ({
      '@type': 'ListItem',
      position: offset + i + 1,
      url: new URL(profileUrl(company), origin).href,
      name: company.companyName,
    })),
  };
}
