/**
 * Lesson data checks. Pure functions only. Returns a list of problems (empty = valid).
 * Run by the lesson tests so broken references fail `npm test`, not the browser.
 */
import { edgeNodeIds } from './paths.ts';
import { isPlateKind, type Lesson } from './types.ts';

export function validateLesson(lesson: Lesson): string[] {
  const problems: string[] = [];
  const nodeIds = new Set<string>();
  for (const n of lesson.scene.nodes) {
    if (nodeIds.has(n.id)) problems.push(`duplicate node id "${n.id}"`);
    nodeIds.add(n.id);
  }
  for (const n of lesson.scene.nodes) {
    if (n.parent !== undefined && !nodeIds.has(n.parent)) {
      problems.push(`node "${n.id}" has unknown parent "${n.parent}"`);
    }
    if (n.size && !isPlateKind(n.kind)) problems.push(`node "${n.id}" has a size but is not a plate`);
  }

  const edges = new Map(lesson.scene.edges.map((e) => [e.id, e] as const));
  if (edges.size !== lesson.scene.edges.length) problems.push('duplicate edge ids');
  for (const e of lesson.scene.edges) {
    for (const id of edgeNodeIds(e)) {
      if (!nodeIds.has(id)) problems.push(`edge "${e.id}" references unknown node "${id}"`);
    }
  }

  if (lesson.steps.length === 0) problems.push('lesson has no steps');
  const stepIds = new Set<string>();
  lesson.steps.forEach((s, i) => {
    const at = `step ${i + 1} ("${s.id}")`;
    if (stepIds.has(s.id)) problems.push(`${at}: duplicate step id`);
    stepIds.add(s.id);
    if (s.text.trim() === '') problems.push(`${at}: empty text`);
    for (const id of [...(s.show ?? []), ...Object.keys(s.nodes ?? {}), ...(s.focus ?? [])]) {
      if (!nodeIds.has(id)) problems.push(`${at}: unknown node "${id}"`);
    }
    for (const f of s.flows ?? []) {
      const edge = edges.get(f.edge);
      if (!edge) {
        problems.push(`${at}: flow uses unknown edge "${f.edge}"`);
        continue;
      }
      if (f.stopAt !== undefined && !edgeNodeIds(edge).includes(f.stopAt)) {
        problems.push(`${at}: stopAt "${f.stopAt}" is not on edge "${f.edge}"`);
      }
    }
  });
  return problems;
}
