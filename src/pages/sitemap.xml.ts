import type { APIRoute } from 'astro';

// @astrojs/sitemap writes /sitemap-index.xml; crawlers often guess this name.
// A route rather than public/_redirects, because the SSR function answers every
// path that isn't a static file.
export const GET: APIRoute = ({ redirect }) => redirect('/sitemap-index.xml', 301);
