/**
 * Lesson registry: every src/lessons/<module>/<NN-slug>/lesson.ts, sorted by module then order.
 * Astro/Vite only (uses import.meta.glob). Adding a lesson = adding a folder; nothing to edit here.
 */
import type { Lesson } from '../engine/types.ts';
import { MODULES } from './modules.ts';

const files = import.meta.glob<{ default: Lesson }>('./*/*/lesson.ts', { eager: true });

const moduleOrder = (id: string) => {
  const i = MODULES.findIndex((m) => m.id === id);
  return i === -1 ? Number.MAX_SAFE_INTEGER : i;
};

export const LESSONS: Lesson[] = Object.values(files)
  .map((f) => f.default)
  .sort((a, b) => moduleOrder(a.module) - moduleOrder(b.module) || a.order - b.order);

export function lessonsIn(moduleId: string): Lesson[] {
  return LESSONS.filter((l) => l.module === moduleId);
}

export function findLesson(moduleId: string, slug: string): Lesson | undefined {
  return LESSONS.find((l) => l.module === moduleId && l.slug === slug);
}
