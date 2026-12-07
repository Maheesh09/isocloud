/**
 * /sitemap.xml, built at build time from the lesson registry (no plugin needed).
 * Lists the home page, every lesson intro and every lesson step. URLs match the site's own
 * links (no trailing slash), so they match each page's canonical link.
 */
import type { APIRoute } from 'astro';
import { introPath, stepPath } from '../engine/player.ts';
import { LESSONS } from '../lessons/index.ts';

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('Set `site` in astro.config.mjs to build the sitemap.');
  const paths = [
    '/',
    ...LESSONS.flatMap((lesson) => [introPath(lesson), ...lesson.steps.map((_, i) => stepPath(lesson, i))]),
  ];
  const urls = paths.map((p) => `  <url><loc>${escapeXml(new URL(p, site).href)}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
