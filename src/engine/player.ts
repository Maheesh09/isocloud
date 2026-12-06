/**
 * Step-player rules. Pure functions only.
 *
 * Visibility: a node listed in some step's `show` is hidden before the first step that shows
 * it, and visible from then on. A node never listed in `show` is visible from step 1.
 * `Step.nodes` overrides apply to that step only (they win over the visibility rule).
 * Metrics: a step shows its own `metrics`, or else the most recent earlier step's.
 */
import type { Lesson, Metric, NodeState } from './types.ts';

export function clampStep(lesson: Lesson, index: number): number {
  return Math.max(0, Math.min(lesson.steps.length - 1, Math.trunc(index)));
}

/** First step index at which each `show`-listed node appears. */
export function firstShown(lesson: Lesson): Map<string, number> {
  const out = new Map<string, number>();
  lesson.steps.forEach((step, i) => {
    for (const id of step.show ?? []) if (!out.has(id)) out.set(id, i);
  });
  return out;
}

export function nodeStatesAt(lesson: Lesson, index: number): Record<string, NodeState> {
  const i = clampStep(lesson, index);
  const appear = firstShown(lesson);
  const out: Record<string, NodeState> = {};
  for (const node of lesson.scene.nodes) {
    const at = appear.get(node.id);
    if (at !== undefined && at > i) out[node.id] = 'hidden';
  }
  return { ...out, ...lesson.steps[i]?.nodes };
}

export function metricsAt(lesson: Lesson, index: number): Metric[] {
  for (let i = clampStep(lesson, index); i >= 0; i--) {
    const m = lesson.steps[i]?.metrics;
    if (m) return m;
  }
  return [];
}

/** URL path of a step (index is 0-based, URL is 1-based). */
export function stepPath(lesson: Pick<Lesson, 'module' | 'slug'>, index: number): string {
  return `/${lesson.module}/${lesson.slug}/${index + 1}`;
}

/** URL path of the lesson's intro (Start) screen. */
export function introPath(lesson: Pick<Lesson, 'module' | 'slug'>): string {
  return `/${lesson.module}/${lesson.slug}`;
}

/** URL path of the lesson's end (recap) screen. */
export function donePath(lesson: Pick<Lesson, 'module' | 'slug'>): string {
  return `/${lesson.module}/${lesson.slug}/done`;
}

/** 0-based index from a 1-based URL segment, or null if it is not a valid step. */
export function parseStep(segment: string | undefined, count: number): number | null {
  if (segment === undefined || !/^\d+$/.test(segment)) return null;
  const n = Number(segment);
  return n >= 1 && n <= count ? n - 1 : null;
}

export type KeyAction = 'next' | 'prev' | 'replay' | 'toggle';

export interface KeyContext {
  /** Focus is in a text field (input, textarea, select, contenteditable). */
  inText: boolean;
  /** Focus is on a control that Space already activates (button, link, summary…). */
  onControl: boolean;
  /** Ctrl, Alt or Meta held. */
  modifier: boolean;
}

/** Keyboard map: ← / → step, R replay, Space pause. */
export function keyAction(key: string, ctx: KeyContext): KeyAction | null {
  if (ctx.inText || ctx.modifier) return null;
  switch (key) {
    case 'ArrowRight':
      return 'next';
    case 'ArrowLeft':
      return 'prev';
    case 'r':
    case 'R':
      return 'replay';
    case ' ':
    case 'Spacebar':
      return ctx.onControl ? null : 'toggle';
    default:
      return null;
  }
}
