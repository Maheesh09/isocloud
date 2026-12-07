/**
 * Checks that every AWS docs page a lesson cites still exists. No dependencies.
 * Runs weekly in CI (.github/workflows/links.yml) because AWS moves and retires pages.
 *
 * AWS docs answer a missing page with a redirect to the guide's front page, not a 404,
 * so any redirect counts as a problem: the page moved or was removed, and the lesson's
 * source (and maybe its facts) need a fresh look.
 *
 * Usage: node scripts/check-sources.ts
 */
import { readdirSync } from 'node:fs';
import type { Lesson } from '../src/engine/types.ts';

const root = new URL('../src/lessons/', import.meta.url);
const lessonFiles = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((m) =>
    readdirSync(new URL(`${m.name}/`, root), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => new URL(`${m.name}/${d.name}/lesson.ts`, root)),
  );

/** url -> lessons that cite it */
const cited = new Map<string, string[]>();
for (const file of lessonFiles) {
  const lesson = ((await import(file.href)) as { default: Lesson }).default;
  for (const s of lesson.sources) {
    const list = cited.get(s.url) ?? [];
    list.push(`${lesson.module}/${lesson.slug}`);
    cited.set(s.url, list);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function check(url: string): Promise<string | null> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: 'manual',
        headers: { 'user-agent': 'isocloud-source-check (+https://github.com/Maheesh09/isocloud)' },
        signal: AbortSignal.timeout(20_000),
      });
      if (res.status === 200) return null;
      if (res.status >= 300 && res.status < 400) {
        return `redirects to ${res.headers.get('location') ?? '(no location)'}: page moved or removed`;
      }
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return `HTTP ${res.status}`;
    } catch (e) {
      if (attempt === 3) return `request failed: ${(e as Error).message}`;
      await sleep(2000 * attempt);
    }
  }
  return null;
}

const urls = [...cited.keys()];
const problems: Array<[string, string]> = [];
const CONCURRENCY = 4;
let next = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < urls.length) {
      const url = urls[next++]!;
      const problem = await check(url);
      if (problem) problems.push([url, problem]);
    }
  }),
);

if (problems.length) {
  console.error(`${problems.length} of ${urls.length} AWS docs sources need a look:`);
  for (const [url, problem] of problems) {
    console.error(`\n  ${url}\n    ${problem}\n    cited by: ${cited.get(url)!.join(', ')}`);
  }
  process.exit(1);
}
console.log(`All ${urls.length} AWS docs sources resolve (${lessonFiles.length} lessons).`);
