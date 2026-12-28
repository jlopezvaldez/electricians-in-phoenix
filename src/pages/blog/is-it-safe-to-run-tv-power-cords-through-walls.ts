import type { APIRoute } from 'astro';

// Retired guide that still gets search traffic. A route as well as a rule in
// public/_redirects, because the SSR function answers every path that isn't a
// static file before Netlify looks at _redirects.
export const GET: APIRoute = ({ redirect }) => redirect('/blog/', 301);
