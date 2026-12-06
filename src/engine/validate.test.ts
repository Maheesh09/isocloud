import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateLesson } from './validate.ts';
import type { Lesson } from './types.ts';

function base(): Lesson {
  return {
    module: 'm',
    slug: 's',
    order: 1,
    title: 'T',
    summary: '',
    minutes: 1,
    level: 'beginner',
    outcomes: [],
    sources: [],
    scene: {
      nodes: [
        { id: 'a', kind: 'user', label: 'A', pos: [0, 0] },
        { id: 'b', kind: 'igw', label: 'B', pos: [2, 0] },
        { id: 'c', kind: 'ec2', label: 'C', pos: [4, 0] },
      ],
      edges: [{ id: 'e', from: 'a', to: 'c', via: ['b'] }],
    },
    steps: [{ id: 'one', title: 'One', text: 'Text.', flows: [{ edge: 'e', kind: 'blocked', stopAt: 'b' }] }],
  };
}

describe('validateLesson', () => {
  it('accepts a valid lesson', () => {
    assert.deepEqual(validateLesson(base()), []);
  });

  it('catches unknown references', () => {
    const l = base();
    l.scene.nodes.push({ id: 'd', kind: 'ec2', label: 'D', pos: [0, 0], parent: 'ghost' });
    l.scene.edges.push({ id: 'f', from: 'a', to: 'nope' });
    l.steps[0]!.show = ['zzz'];
    l.steps[0]!.flows!.push({ edge: 'missing', kind: 'request' });
    const p = validateLesson(l);
    assert.ok(p.some((s) => s.includes('unknown parent "ghost"')));
    assert.ok(p.some((s) => s.includes('unknown node "nope"')));
    assert.ok(p.some((s) => s.includes('unknown node "zzz"')));
    assert.ok(p.some((s) => s.includes('unknown edge "missing"')));
  });

  it('catches a stopAt that is not on the edge', () => {
    const l = base();
    l.scene.nodes.push({ id: 'x', kind: 'sg', label: 'X', pos: [0, 2] });
    l.steps[0]!.flows = [{ edge: 'e', kind: 'blocked', stopAt: 'x' }];
    assert.ok(validateLesson(l).some((s) => s.includes('stopAt "x" is not on edge "e"')));
  });

  it('catches duplicates, empty text and sizes on blocks', () => {
    const l = base();
    l.scene.nodes.push({ id: 'a', kind: 'ec2', label: 'dup', pos: [0, 0], size: [2, 2] });
    l.steps.push({ id: 'one', title: 'Again', text: '  ' });
    const p = validateLesson(l);
    assert.ok(p.some((s) => s.includes('duplicate node id "a"')));
    assert.ok(p.some((s) => s.includes('has a size but is not a plate')));
    assert.ok(p.some((s) => s.includes('duplicate step id')));
    assert.ok(p.some((s) => s.includes('empty text')));
  });
});
