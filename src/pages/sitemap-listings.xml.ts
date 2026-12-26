import type { APIRoute } from 'astro';
import { getAllLiveListings } from '@lib/pocketbase';
import { profileUrl } from '@lib/slug';

// Profile pages are SSR and dynamic, so @astrojs/sitemap can't see them. This
// route lists every published listing; it's referenced from robots.txt.
export const GET: APIRoute = async ({ site }) => {
  const origin = (site ?? new URL('https://electriciansinphoenix.com/')).toString();
  const listings = await getAllLiveListings();

  const urls = listings
    .map((c) => {
      const loc = new URL(profileUrl(c), origin).href;
      const lastmod = c.updated
        ? new Date(c.updated).toISOString()
        : undefined;
      return `  <url><loc>${loc}</loc>${
        lastmod ? `<lastmod>${lastmod}</lastmod>` : ''
      }</url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
