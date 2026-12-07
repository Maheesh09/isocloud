import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEEDBACK_URL, REPO_URL, SITE_URL, newIssueUrl, stepReportUrl } from './site.ts';

const lesson = {
  module: 'serverless',
  slug: 'eventbridge-rules',
  title: 'EventBridge: send each event where it belongs',
  steps: [{ title: 'The goal' }, { title: 'Break it: one small letter' }],
} as Parameters<typeof stepReportUrl>[0];

describe('site links', () => {
  it('SITE_URL matches `site` in astro.config.mjs', () => {
    const config = readFileSync(new URL('../astro.config.mjs', import.meta.url), 'utf8');
    assert.match(config, new RegExp(`site:\\s*'${SITE_URL.replace(/[.]/g, '\\.')}'`));
  });

  it('feedback opens the template chooser', () => {
    assert.equal(FEEDBACK_URL, `${REPO_URL}/issues/new/choose`);
  });

  it('newIssueUrl encodes the template, title and fields', () => {
    const u = new URL(newIssueUrl('bug.yml', 'A & B', { step: '2 of 9' }));
    assert.equal(u.origin + u.pathname, `${REPO_URL}/issues/new`);
    assert.equal(u.searchParams.get('template'), 'bug.yml');
    assert.equal(u.searchParams.get('title'), 'A & B');
    assert.equal(u.searchParams.get('step'), '2 of 9');
  });

  it('stepReportUrl fills in the lesson, step and page', () => {
    const u = new URL(stepReportUrl(lesson, 1, 'wrong-info'));
    assert.equal(u.searchParams.get('template'), 'wrong-info.yml');
    assert.equal(u.searchParams.get('title'), '[Wrong info] EventBridge: send each event where it belongs, step 2');
    assert.equal(u.searchParams.get('lesson'), 'EventBridge: send each event where it belongs (serverless/eventbridge-rules)');
    assert.equal(u.searchParams.get('step'), '2 of 2: Break it: one small letter');
    assert.equal(u.searchParams.get('page'), `${SITE_URL}/serverless/eventbridge-rules/2`);
  });

  it('every pre-filled field exists in its issue form', () => {
    for (const kind of ['wrong-info', 'bug'] as const) {
      const form = readFileSync(new URL(`../.github/ISSUE_TEMPLATE/${kind}.yml`, import.meta.url), 'utf8');
      const ids = new Set([...form.matchAll(/^\s+id:\s*([\w-]+)\s*$/gm)].map((m) => m[1]));
      const u = new URL(stepReportUrl(lesson, 0, kind));
      for (const key of u.searchParams.keys()) {
        if (key === 'template' || key === 'title') continue;
        assert.ok(ids.has(key), `${kind}.yml has no field with id "${key}"`);
      }
    }
  });
});
