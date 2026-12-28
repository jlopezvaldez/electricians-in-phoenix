import { defineConfig } from 'astro/config';
import tailwind from "@astrojs/tailwind";
import netlify from "@astrojs/netlify";
import 'dotenv/config';

import sitemap from "@astrojs/sitemap";
import { CITIES } from './src/lib/cities.js';
import { servicePaths } from './src/lib/services.js';

const SITE = 'https://electriciansinphoenix.com/';

// URL shape on Netlify:
//   - prerendered pages (/blog, /blog/<slug>) are served with a trailing slash
//   - SSR pages answer without one, and their canonical is slash-less
// @astrojs/sitemap emits every route with a trailing slash, so SSR pages are
// filtered out of the auto list and re-added here in their canonical form.
// Per-listing profile URLs live in the dynamic /sitemap-listings.xml.
const SSR_PAGES = [
  'about',
  'advertise',
  'contact',
  'submit',
  'emergency-electrician-phoenix',
  'residential-electrician-phoenix',
  'privacy',
  'terms',
  ...CITIES.map((c) => `electricians/${c.slug}`),
  ...servicePaths.map((p) => p.slice(1)),
];
const customPages = SSR_PAGES.map((p) => `${SITE}${p}`);
const ssrWithSlash = new Set(SSR_PAGES.map((p) => `${SITE}${p}/`));

// /admin edits src/data/listings.json on this machine. The route is only added
// by `astro dev`, so production builds don't contain it at all.
const devAdmin = {
  name: 'dev-admin',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') {
        injectRoute({ pattern: '/admin', entrypoint: './src/dev/admin.astro' });
      }
    },
  },
};

// https://astro.build/config
export default defineConfig({
  integrations: [
    tailwind(),
    devAdmin,
    sitemap({
      customPages,
      filter: (page) => !ssrWithSlash.has(page),
    }),
  ],
  output: 'server',
  adapter: netlify(),
  site: SITE,
});
