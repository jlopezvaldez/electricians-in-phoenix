/**
 * A rating is only shown when we can say where it came from and how many
 * reviews are behind it: the listing needs `rating`, `ratingSource` (for
 * example "Google") and `reviewCount`. Anything less is hidden.
 *
 * These are third-party ratings, so never emit them as aggregateRating JSON-LD.
 *
 * @param {Record<string, any> | null | undefined} company
 * @returns {{ value: number, source: string, count: number } | null}
 */
export function sourcedRating(company) {
  const value = Number(company?.rating);
  const source = String(company?.ratingSource ?? '').trim();
  const count = Number(company?.reviewCount);
  if (!(value > 0 && value <= 5) || !source || !Number.isInteger(count) || count < 1) {
    return null;
  }
  return { value, source, count };
}

/** "Google · 128 reviews" */
export function ratingAttribution({ source, count }) {
  return `${source} · ${count.toLocaleString('en-US')} ${count === 1 ? 'review' : 'reviews'}`;
}
