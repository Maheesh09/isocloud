// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  // Public URL: used for canonical links, og:url, og:image and the sitemap.
  site: 'https://isocloud.vercel.app',
  integrations: [react(), mdx()],
});
