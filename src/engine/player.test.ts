import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampStep,
  donePath,
  firstShown,
  introPath,
  keyAction,
  metricsAt,
  nodeStatesAt,
  parseStep,
  stepPath,
  type KeyContext,
} from './player.ts';
import type { Lesson } from './types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'demo',
  order: 1,
  title: 'Demo',
  summary: '',
  minutes: 1,
  level: 'beginner',
  outcomes: [],
  sources: [],
  scene: {
    nodes: [
      { id: 'user', kind: 'user', label: 'User', pos: [0, 0] },
      { id: 'vpc', kind: 'vpc', label: 'VPC', pos: [2, 0], size: [3, 3] },
      { id: 'ec2', kind: 'ec2', label: 'EC2', pos: [3, 1], parent: 'vpc' },
    ],
    edges: [],
  },
  steps: [
    { id: 'a', title: 'A', text: 'a', metrics: [{ id: 'm', label: 'M', value: '1' }] },
    { id: 'b', title: 'B', text: 'b', show: ['vpc'] },
    { id: 'c', title: 'C', text: 'c', show: ['ec2'], nodes: { user: 'dim' } },
    { id: 'd', title: 'D', text: 'd', metrics: [{ id: 'm', label: 'M', value: '2' }], nodes: { vpc: 'hidden' } },
  ],
};

describe('clampStep', () => {
  it('keeps the index inside the lesson', () => {
    assert.equal(clampStep(lesson, -3), 0);
    assert.equal(clampStep(lesson, 2), 2);
    assert.equal(clampStep(lesson, 99), 3);
  });
});

describe('firstShown', () => {
  it('records the first step that shows each node', () => {
    assert.deepEqual([...firstShown(lesson)], [
      ['vpc', 1],
      ['ec2', 2],
    ]);
  });
});

describe('nodeStatesAt', () => {
  it('hides nodes until the step that shows them', () => {
    assert.deepEqual(nodeStatesAt(lesson, 0), { vpc: 'hidden', ec2: 'hidden' });
    assert.deepEqual(nodeStatesAt(lesson, 1), { ec2: 'hidden' });
  });

  it('keeps shown nodes visible later and applies this step’s overrides only', () => {
    assert.deepEqual(nodeStatesAt(lesson, 2), { user: 'dim' });
  });

  it('lets a step override win over visibility', () => {
    assert.deepEqual(nodeStatesAt(lesson, 3), { vpc: 'hidden' });
  });
});

describe('metricsAt', () => {
  it('carries the latest metrics forward', () => {
    assert.equal(metricsAt(lesson, 0)[0]!.value, '1');
    assert.equal(metricsAt(lesson, 2)[0]!.value, '1');
    assert.equal(metricsAt(lesson, 3)[0]!.value, '2');
  });

  it('is empty before any step defines metrics', () => {
    const l = { ...lesson, steps: [{ id: 'x', title: 'X', text: 'x' }] };
    assert.deepEqual(metricsAt(l, 0), []);
  });
});

describe('stepPath / parseStep', () => {
  it('uses 1-based step numbers in URLs', () => {
    assert.equal(stepPath(lesson, 0), '/networking/demo/1');
    assert.equal(stepPath(lesson, 3), '/networking/demo/4');
  });

  it('has intro and done paths around the steps', () => {
    assert.equal(introPath(lesson), '/networking/demo');
    assert.equal(donePath(lesson), '/networking/demo/done');
    assert.equal(parseStep('done', 4), null);
  });

  it('parses valid step numbers only', () => {
    assert.equal(parseStep('1', 4), 0);
    assert.equal(parseStep('4', 4), 3);
    for (const bad of ['0', '5', '-1', '1.5', 'abc', '', undefined]) {
      assert.equal(parseStep(bad, 4), null, String(bad));
    }
  });
});

describe('keyAction', () => {
  const free: KeyContext = { inText: false, onControl: false, modifier: false };

  it('maps arrows, R and Space', () => {
    assert.equal(keyAction('ArrowRight', free), 'next');
    assert.equal(keyAction('ArrowLeft', free), 'prev');
    assert.equal(keyAction('r', free), 'replay');
    assert.equal(keyAction('R', free), 'replay');
    assert.equal(keyAction(' ', free), 'toggle');
    assert.equal(keyAction('x', free), null);
  });

  it('ignores keys while typing or with modifiers', () => {
    assert.equal(keyAction('ArrowRight', { ...free, inText: true }), null);
    assert.equal(keyAction('r', { ...free, modifier: true }), null);
  });

  it('leaves Space to a focused button', () => {
    assert.equal(keyAction(' ', { ...free, onControl: true }), null);
    assert.equal(keyAction('ArrowRight', { ...free, onControl: true }), 'next');
  });
});
