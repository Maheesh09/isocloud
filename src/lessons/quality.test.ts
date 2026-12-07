import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkQuality, QUALITY } from './quality.ts';
import type { Lesson, Step } from '../engine/types.ts';
import sqsQueues from './serverless/02-sqs-queues/lesson.ts';

const clone = (l: Lesson): Lesson => structuredClone(l);

describe('checkQuality', () => {
  it('passes a lesson that meets the bar', () => {
    assert.deepEqual(checkQuality(sqsQueues), []);
  });

  it('rejects too few steps, and a lesson that does not open with setup and end with recap', () => {
    const l = clone(sqsQueues);
    l.steps = l.steps.slice(1, 5);
    const problems = checkQuality(l).join('\n');
    assert.match(problems, /needs 8 to 10/);
    assert.match(problems, /first step must have the "setup" badge/);
    assert.match(problems, /last step must have the "recap" badge/);
  });

  it('rejects a lesson with no fix step', () => {
    const l = clone(sqsQueues);
    l.steps = l.steps.map((s): Step => (s.badge === 'fix' ? { ...s, badge: 'build' } : s));
    assert.match(checkQuality(l).join('\n'), /at least one "fix" step/);
  });

  it('rejects a wall of text in one step', () => {
    const l = clone(sqsQueues);
    l.steps[1] = { ...l.steps[1]!, text: 'word '.repeat(QUALITY.maxWordsPerStep + 1) };
    assert.match(checkQuality(l).join('\n'), /step 2 .* words; keep it to 90/);
  });

  it('rejects too few sources and callouts', () => {
    const l = clone(sqsQueues);
    l.sources = l.sources.slice(0, 1);
    l.steps = l.steps.map(({ callout: _c, ...s }) => s);
    const problems = checkQuality(l).join('\n');
    assert.match(problems, /needs at least 3$/m);
    assert.match(problems, /callouts; needs at least 2/);
  });
});
