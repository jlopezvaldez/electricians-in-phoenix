# Listing pipeline

Four scripts that get electricians into the `electrical_companies` collection.
Nothing publishes automatically — everything lands with `live=false`.

```
ROC posting list ──► extract-roc ──► find-websites ──► import-listings ──► review ──► live
                                          ▲
                     places.mjs --discover ┘  (optional, needs an API key)
```

## Collection schema

The scripts write only these fields, matching the collection exactly:

| Field | Type | Notes |
|---|---|---|
| `companyName` | text | DBA preferred over the registered entity name |
| `phone` | text | normalized to `(602) 555-0142`; **not in the ROC data** |
| `href` | text | filled by `find-websites` or `places` |
| `rating` | text | written as a string, e.g. `"4.8"` — the field is text, not number |
| `body` | text | generated: license class, ROC number, city, year active |
| `city` / `zip` / `address` | text | |
| `live` | bool | `false` unless you pass `--publish` |

There is no `licenseNumber` field, so the ROC number is folded into `body`.
`featured` is written only if the collection has it — add it to enable the paid
slot on the homepage.

## 1. Extract from the ROC posting list

Download the current list from [roc.az.gov/posting-list](https://roc.az.gov/posting-list).

```bash
node scripts/extract-roc.mjs ROC_Posting-List_2026-08-24.csv
node scripts/extract-roc.mjs ROC_Posting-List_2026-08-24.csv --class R-11,CR-11
node scripts/extract-roc.mjs ROC_Posting-List_2026-08-24.csv --statewide
```

Electrical classifications: **R-11** residential (default), **CR-11** dual,
**C-11** commercial. `A-11` is *Steel and Aluminum Erection* — not electrical.

> The state's export contains a stray unescaped quote around record 38171 that
> breaks naive CSV parsers and silently truncates the file to ~38k rows. The
> parser in `lib/normalize.mjs` recovers from it; if you process this file with
> another tool, check your row count against the banner in line 1.

## 2. Find websites

No API key. Generates candidate domains from each business name, drops the ones
that don't resolve in DNS, fetches the survivors, and scores the page content.

```bash
node scripts/find-websites.mjs data/roc-r-11.csv
node scripts/find-websites.mjs data/roc-r-11.csv --limit 30 --verbose
```

A match must clear two hard gates — an **Arizona signal** (the word Arizona, a
602/480/623/928/520 number, the city, or the ZIP) **and** the business name.
Both are required: a national "Aaron Electric" with a perfect name match and no
location is the exact false positive this rejects. Raise `--min-score` (default
7) to tighten further.

## 3. Import

```bash
node scripts/import-listings.mjs data/roc-r-11-sites.csv --allow-no-phone --dry-run
node scripts/import-listings.mjs data/roc-r-11-sites.csv --allow-no-phone
```

Dedupes within the file and against the database (by phone, and by name+city).
`--dry-run` works with no credentials at all, so you can validate a CSV before
setting anything up. `--publish` sets `live=true` — don't use it on a bulk
import you haven't reviewed.

## 4. Phone numbers and ratings (optional, paid)

The ROC register has no phone numbers. `places.mjs` fills them from the Google
Places API.

```bash
node scripts/places.mjs --discover --out data/places.csv   # find businesses
node scripts/places.mjs --refresh                          # top up existing rows
```

**Places ToS:** `place_id` may be stored indefinitely, but names, phones,
ratings and addresses must not be cached beyond **30 days**. Run `--refresh` on
a schedule if you display Places-sourced data.

## Environment

Copy `.env.example` to `.env`:

```
POCKETBASE_URL=http://127.0.0.1:8090
POCKETBASE_ADMIN_EMAIL=
POCKETBASE_ADMIN_PASSWORD=
GOOGLE_MAPS_API_KEY=
```
