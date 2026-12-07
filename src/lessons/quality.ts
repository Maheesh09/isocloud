/**
 * Teaching-quality rules every lesson must meet, on top of validateLesson (which checks structure).
 *
 * The limits come from the lessons already on the site (December 2026): they all pass, so a new
 * lesson that fails is below the current standard. Change a limit only on purpose, and say why in
 * the commit message. Used by lessons.test.ts and described in .claude/skills/lesson-author/SKILL.md.
 */
import type { Lesson } from '../engine/types.ts';

export const QUALITY = {
  /** Steps per lesson. Short enough to finish in one sitting, long enough to build, break and fix. */
  minSteps: 8,
  maxSteps: 10,
  /** Words in one step's text. Longer steps stop people reading; split the idea instead. */
  maxWordsPerStep: 90,
  /** Characters in a step title (it sits in the step panel and the timeline). */
  maxTitleChars: 48,
  /** "You'll learn" checklist items. */
  minOutcomes: 3,
  maxOutcomes: 5,
  /** Official AWS docs pages the lesson's facts were checked against. */
  minSources: 3,
  /** Callout boxes (key idea, watch out, try it) across the lesson. */
  minCallouts: 2,
  /** Estimated minutes to finish. */
  minMinutes: 5,
  maxMinutes: 12,
  /** Characters in the summary shown on cards and in search results. */
  maxSummaryChars: 170,
} as const;

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Problems with a lesson's teaching shape. An empty list means it meets the bar. */
export function checkQuality(lesson: Lesson): string[] {
  const q = QUALITY;
  const problems: string[] = [];
  const { steps } = lesson;

  if (steps.length < q.minSteps || steps.length > q.maxSteps) {
    problems.push(`has ${steps.length} steps; needs ${q.minSteps} to ${q.maxSteps}`);
  }
  if (steps[0]?.badge !== 'setup') problems.push('first step must have the "setup" badge');
  if (steps.at(-1)?.badge !== 'recap') problems.push('last step must have the "recap" badge');
  if (!steps.some((s) => s.badge === 'fix')) {
    problems.push('needs at least one "fix" step (show something going wrong, then put it right)');
  }

  steps.forEach((s, i) => {
    const at = `step ${i + 1} (${s.id})`;
    const n = words(s.text);
    if (n > q.maxWordsPerStep) problems.push(`${at}: ${n} words; keep it to ${q.maxWordsPerStep}`);
    if (s.title.length > q.maxTitleChars) {
      problems.push(`${at}: title is ${s.title.length} characters; keep it to ${q.maxTitleChars}`);
    }
  });

  const callouts = steps.filter((s) => s.callout).length;
  if (callouts < q.minCallouts) problems.push(`has ${callouts} callouts; needs at least ${q.minCallouts}`);

  const o = lesson.outcomes.length;
  if (o < q.minOutcomes || o > q.maxOutcomes) {
    problems.push(`has ${o} outcomes; needs ${q.minOutcomes} to ${q.maxOutcomes}`);
  }
  if (lesson.sources.length < q.minSources) {
    problems.push(`cites ${lesson.sources.length} AWS docs pages; needs at least ${q.minSources}`);
  }
  if (lesson.minutes < q.minMinutes || lesson.minutes > q.maxMinutes) {
    problems.push(`minutes is ${lesson.minutes}; expected ${q.minMinutes} to ${q.maxMinutes}`);
  }
  if (lesson.summary.length > q.maxSummaryChars) {
    problems.push(`summary is ${lesson.summary.length} characters; keep it to ${q.maxSummaryChars}`);
  }
  return problems;
}
