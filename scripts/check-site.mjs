#!/usr/bin/env node
/**
 * Checks the built site in dist/ (run `npm run build` first). No dependencies.
 *
 * - Every internal link, script, stylesheet and image points to a file that exists.
 * - Every page has a <title>, a meta description, an og:image, and a canonical link
 *   (or `noindex` instead, like the 404 page).
 * - Every sitemap URL is a real page, and every lesson page is in the sitemap.
 *
 * Usage: node scripts/check-site.mjs [distDir]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = process.argv[2] ?? 'dist';
if (!existsSync(dist)) {
  console.error(`No ${dist}/ folder. Run \`npm run build\` first.`);
  process.exit(1);
}

/** All files under a folder, as paths relative to it with forward slashes. */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const full = join(dir, d.name);
    return d.isDirectory() ? walk(full) : [relative(dist, full).split(sep).join('/')];
  });
}

/** Does a site path like /networking/request-to-ec2 or /_astro/x.css resolve to a file? */
function resolves(urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath);
  } catch {
    return false;
  }
  p = p.replace(/^\/+/, '');
  const candidates = [p, join(p, 'index.html'), `${p}.html`];
  return candidates.some((c) => {
    const full = join(dist, c);
    return existsSync(full) && statSync(full).isFile();
  });
}

/** Site path of an HTML file: about/index.html -> /about, index.html -> / */
function pagePath(file) {
  const p = '/' + file.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  return p.length > 1 ? p.replace(/\/$/, '') : '/';
}

const errors = [];
const files = walk(dist);
const pages = files.filter((f) => f.endsWith('.html'));
const pagePaths = new Set(pages.map(pagePath));

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const metaContent = (html, key, value) =>
  [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]).find((t) => attr(t, key) === value);

for (const page of pages) {
  const html = readFileSync(join(dist, page), 'utf8');
  const where = `${page}:`;

  // 1. Internal references must exist.
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    if (!ref.startsWith('/') || ref.startsWith('//')) continue; // external, relative or anchor
    const path = ref.split(/[?#]/)[0];
    if (!resolves(path)) errors.push(`${where} broken link ${ref}`);
  }
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) {
    for (const part of m[1].split(',')) {
      const ref = part.trim().split(/\s+/)[0];
      if (ref.startsWith('/') && !ref.startsWith('//') && !resolves(ref.split(/[?#]/)[0])) {
        errors.push(`${where} broken srcset entry ${ref}`);
      }
    }
  }

  // 2. Head tags for search engines and link previews.
  if (!/<title>[^<]+<\/title>/.test(html)) errors.push(`${where} missing <title>`);
  if (!attr(metaContent(html, 'name', 'description') ?? '', 'content')) {
    errors.push(`${where} missing meta description`);
  }
  const ogImage = attr(metaContent(html, 'property', 'og:image') ?? '', 'content');
  if (!ogImage) errors.push(`${where} missing og:image`);
  else if (!resolves(new URL(ogImage).pathname)) errors.push(`${where} og:image file not found: ${ogImage}`);

  const noindex = /<meta\s+name="robots"\s+content="[^"]*noindex/.test(html);
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)?.[1];
  if (!noindex) {
    if (!canonical) errors.push(`${where} missing canonical link`);
    else if (new URL(canonical).pathname !== pagePath(page)) {
      errors.push(`${where} canonical ${canonical} does not match the page path ${pagePath(page)}`);
    }
  }
}

// 3. Sitemap: every URL is a page; every lesson intro and step page is listed.
const sitemapFile = join(dist, 'sitemap.xml');
if (!existsSync(sitemapFile)) {
  errors.push('sitemap.xml: missing');
} else {
  const locs = [...readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (m) => new URL(m[1].replace(/&amp;/g, '&')).pathname,
  );
  if (new Set(locs).size !== locs.length) errors.push('sitemap.xml: duplicate URLs');
  for (const loc of locs) {
    if (!pagePaths.has(loc)) errors.push(`sitemap.xml: ${loc} is not a built page`);
  }
  const listed = new Set(locs);
  for (const p of pagePaths) {
    const isLessonPage = /^\/[^/]+\/[^/]+(\/\d+)?$/.test(p);
    if (isLessonPage && !listed.has(p)) errors.push(`sitemap.xml: missing ${p}`);
  }
}

if (errors.length) {
  console.error(`Site check failed with ${errors.length} problem(s):`);
  for (const e of errors.slice(0, 100)) console.error(`  - ${e}`);
  if (errors.length > 100) console.error(`  ...and ${errors.length - 100} more`);
  process.exit(1);
}
console.log(`Site check passed: ${pages.length} pages, ${files.length} files.`);
