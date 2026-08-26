// Shared helpers for the listing import + enrichment scripts.

/** RFC4180-ish CSV parser. Handles quoted fields, escaped quotes, CRLF. */
export function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    let dirty = false;

    for (let i = 0; i < text.length; i++) {
        const c = text[i];

        if (inQuotes) {
            if (c === '"') {
                if (text[i + 1] === '"') { field += '"'; i++; }
                else {
                    // A closing quote must be followed by a delimiter, a line
                    // break, or EOF. Anything else means the source has a stray
                    // unescaped quote (the AZ ROC export has one) — keep it as
                    // a literal character instead of falling out of quote mode
                    // and corrupting every row that follows.
                    const next = text[i + 1];
                    if (next === undefined || next === ',' || next === '\n' || next === '\r') inQuotes = false;
                    else field += '"';
                }
            } else field += c;
            continue;
        }

        if (c === '"') { inQuotes = true; dirty = true; }
        else if (c === ',') { row.push(field); field = ''; dirty = true; }
        else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; dirty = false; }
        else if (c !== '\r') { field += c; dirty = true; }
    }

    if (dirty || field) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

const HEADER_ALIASES = {
    companyName: ['companyname', 'company', 'businessname', 'business name', 'name', 'dba', 'legalname', 'company name', 'business'],
    phone: ['phone', 'phonenumber', 'telephone', 'phone number', 'businessphone', 'primaryphone', 'tel'],
    href: ['website', 'url', 'href', 'web', 'websiteurl', 'site'],
    address: ['address', 'street', 'streetaddress', 'address1', 'mailingaddress', 'street address'],
    city: ['city', 'town', 'mailingcity'],
    zip: ['zip', 'zipcode', 'postalcode', 'postal', 'zip code'],
    rating: ['rating', 'stars', 'avgrating', 'averagerating'],
    body: ['body', 'description', 'about', 'summary'],
    licenseNumber: ['license', 'licensenumber', 'licenseno', 'roc', 'rocnumber', 'license number', 'license #'],
    licenseClass: ['class', 'classification', 'licenseclass', 'licensetype', 'license class'],
};

/** Map a CSV header row onto our field names. Returns { fieldName: columnIndex }. */
export function mapHeaders(headerRow) {
    const map = {};
    headerRow.forEach((raw, i) => {
        const key = raw.trim().toLowerCase().replace(/[_\-.]/g, ' ').replace(/\s+/g, ' ').trim();
        const compact = key.replace(/\s/g, '');
        for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
            if (map[field] !== undefined) continue;
            if (aliases.includes(key) || aliases.includes(compact)) map[field] = i;
        }
    });
    return map;
}

/** (602) 555-0142 — or '' if it isn't a usable 10-digit US number. */
export function normalizePhone(value) {
    let d = String(value ?? '').replace(/\D/g, '');
    if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
    if (d.length !== 10) return '';
    if (/^(\d)\1{9}$/.test(d)) return ''; // 0000000000 and friends
    return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export function normalizeZip(value) {
    const m = String(value ?? '').match(/\b(\d{5})(?:-\d{4})?\b/);
    return m ? m[1] : '';
}

export function normalizeUrl(value) {
    const raw = String(value ?? '').trim();
    if (!raw || /^n\/?a$/i.test(raw)) return '';
    const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
        const u = new URL(withScheme);
        if (!u.hostname.includes('.')) return '';
        return u.href.replace(/\/$/, '');
    } catch {
        return '';
    }
}

/** Collapse whitespace and strip the corporate noise that makes names ugly in a list. */
export function normalizeName(value) {
    return String(value ?? '')
        .replace(/\s+/g, ' ')
        .replace(/[,\s]+(inc|llc|l\.l\.c|corp|co|ltd)\.?$/i, '')
        .trim();
}

export function titleCaseCity(value) {
    return String(value ?? '')
        .toLowerCase()
        .replace(/\b[a-z]/g, (c) => c.toUpperCase())
        .replace(/\s+/g, ' ')
        .trim();
}

/** Phoenix metro / Maricopa County. Anything else is dropped unless --all. */
export const METRO_CITIES = new Set([
    'phoenix', 'mesa', 'chandler', 'scottsdale', 'glendale', 'gilbert', 'tempe',
    'peoria', 'surprise', 'goodyear', 'buckeye', 'avondale', 'el mirage',
    'litchfield park', 'tolleson', 'youngtown', 'sun city', 'sun city west',
    'anthem', 'apache junction', 'cave creek', 'carefree', 'fountain hills',
    'gold canyon', 'guadalupe', 'laveen', 'paradise valley', 'queen creek',
    'rio verde', 'san tan valley', 'tortilla flat', 'wickenburg', 'waddell',
    'new river', 'higley', 'maricopa', 'ahwatukee',
]);

/** Dedupe keys: same phone, or same normalized name in the same city. */
export function dedupeKeys(record) {
    const keys = [];
    const phone = normalizePhone(record.phone);
    if (phone) keys.push(`tel:${phone.replace(/\D/g, '')}`);

    const name = normalizeName(record.companyName).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (name) keys.push(`name:${name}|${String(record.city ?? '').toLowerCase().trim()}`);

    return keys;
}
