# Managing listings

Every listing lives in `src/data/listings.json`. There is no database: edit the
file with one of the tools below, then commit and push to publish.

**In the browser** (add, approve, edit, set plans):

```bash
npm run dev        # then open http://localhost:4321/admin
```

`/admin` has no login. It only exists while `npm run dev` is running on your
computer and isn't part of the production build.

**In the terminal:**

```bash
npm run listings:add                                   # asks for each field
npm run listings:update -- gideon                      # show a listing
npm run listings:update -- gideon --live true          # approve / publish
npm run listings:update -- gideon --plan featured      # basic | featured | sponsor
```

New submissions from `/submit` arrive in Netlify under **Forms → submit-listing**.
Copy the ones you approve into `/admin` or `npm run listings:add`.

Contact emails are stored separately in `data/listing-contacts.json`, which is
gitignored because the submit page promises they are never published. Back that
file up yourself; it isn't in git.

## Exporting from PocketBase

```bash
npm run listings:export -- https://YOUR-APP.pockethost.io --dry-run
npm run listings:export -- https://YOUR-APP.pockethost.io
```

This merges into the existing file: missing listings are added, and the most
recently updated copy wins when both sides have the same id. `--overwrite` starts
from scratch instead. If the API hides unpublished records, set
`POCKETBASE_ADMIN_EMAIL` and `POCKETBASE_ADMIN_PASSWORD` in `.env` first.

# Bulk import pipeline

Four scripts that get electricians into `src/data/listings.json` in bulk.
Nothing publishes automatically — everything lands with `live=false`.

```
ROC posting list ──► extract-roc ──► find-websites ──► import-listings ──► review ──► live
                                          ▲
                     places.mjs --discover ┘  (optional, needs an API key)
```

## Listing fields

| Field | Type | Notes |
|---|---|---|
| `companyName` | text | DBA preferred over the registered entity name |
| `phone` | text | normalized to `(602) 555-0142`; **not in the ROC data** |
| `href` | text | filled by `find-websites` or `places` |
| `rating` | text | written as a string, e.g. `"4.8"` — the field is text, not number. Only shown on the site when the next two are filled in |
| `ratingSource` | text | where the rating came from, e.g. `Google` |
| `reviewCount` | text | how many reviews are behind the rating, e.g. `"128"` |
| `body` | text | generated: license class, ROC number, city, year active |
| `city` / `zip` / `address` | text | |
| `licenseNumber` / `licenseClass` | text | from the ROC list |
| `live` | bool | `false` unless you pass `--publish` |
| `plan` | text | `basic`, `featured` or `sponsor`; the tools keep `featured` in sync |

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

Dedupes within the file and against `listings.json` (by phone, and by name+city).
`--dry-run` shows what would be added without writing anything. `--publish` sets `live=true` — don't use it on a bulk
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

The site itself needs none. Copy `.env.example` to `.env` for the scripts:

```
GOOGLE_MAPS_API_KEY=          # places.mjs
POCKETBASE_URL=               # export-pocketbase.mjs only
POCKETBASE_ADMIN_EMAIL=
POCKETBASE_ADMIN_PASSWORD=
```
