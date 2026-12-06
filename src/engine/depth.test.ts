import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nestingDepth, sortByDepth } from './depth.ts';
import { isPlateKind, type NodeKind, type SceneNode } from './types.ts';

function node(
  id: string,
  kind: NodeKind,
  pos: SceneNode['pos'],
  extra: Partial<SceneNode> = {},
): SceneNode {
  return { id, kind, label: id, pos, ...extra };
}

const ids = (nodes: SceneNode[]) => nodes.map((n) => n.id);

describe('isPlateKind', () => {
  it('treats containers as plates and services as blocks', () => {
    for (const k of ['region', 'az', 'vpc', 'subnet'] as const) assert.equal(isPlateKind(k), true);
    for (const k of ['ec2', 'igw', 'user', 's3'] as const) assert.equal(isPlateKind(k), false);
  });
});

describe('nestingDepth', () => {
  const vpc = node('vpc', 'vpc', [0, 0]);
  const subnet = node('subnet', 'subnet', [1, 1], { parent: 'vpc' });
  const ec2 = node('ec2', 'ec2', [2, 2], { parent: 'subnet' });
  const byId = new Map([vpc, subnet, ec2].map((n) => [n.id, n]));

  it('counts ancestors', () => {
    assert.equal(nestingDepth(vpc, byId), 0);
    assert.equal(nestingDepth(subnet, byId), 1);
    assert.equal(nestingDepth(ec2, byId), 2);
  });

  it('stops at a missing parent', () => {
    const orphan = node('o', 'subnet', [0, 0], { parent: 'nope' });
    assert.equal(nestingDepth(orphan, byId), 0);
  });

  it('does not loop forever on a parent cycle', () => {
    const a = node('a', 'vpc', [0, 0], { parent: 'b' });
    const b = node('b', 'vpc', [0, 0], { parent: 'a' });
    const map = new Map([a, b].map((n) => [n.id, n]));
    assert.equal(nestingDepth(a, map), 1);
  });
});

describe('sortByDepth', () => {
  it('draws plates before blocks, even when the block is further back', () => {
    const sorted = sortByDepth([
      node('ec2', 'ec2', [0, 0]),
      node('vpc', 'vpc', [5, 5]),
    ]);
    assert.deepEqual(ids(sorted), ['vpc', 'ec2']);
  });

  it('draws outer plates before nested plates', () => {
    const sorted = sortByDepth([
      node('subnet', 'subnet', [0, 0], { parent: 'vpc' }),
      node('vpc', 'vpc', [1, 1], { parent: 'region' }),
      node('region', 'region', [2, 2]),
    ]);
    assert.deepEqual(ids(sorted), ['region', 'vpc', 'subnet']);
  });

  it('draws sibling plates by z, then back-to-front', () => {
    const sorted = sortByDepth([
      node('front', 'subnet', [4, 4]),
      node('back', 'subnet', [0, 0]),
      node('raised', 'subnet', [0, 0, 1]),
    ]);
    assert.deepEqual(ids(sorted), ['back', 'front', 'raised']);
  });

  it('draws blocks back-to-front by gx + gy', () => {
    const sorted = sortByDepth([
      node('c', 'ec2', [3, 3]),
      node('a', 'ec2', [0, 0]),
      node('b', 'ec2', [2, 1]),
    ]);
    assert.deepEqual(ids(sorted), ['a', 'b', 'c']);
  });

  it('draws stacked blocks bottom-up by z', () => {
    const sorted = sortByDepth([
      node('top', 'ec2', [1, 1, 2]),
      node('bottom', 'ec2', [1, 1]),
    ]);
    assert.deepEqual(ids(sorted), ['bottom', 'top']);
  });

  it('breaks ties by id so the order is deterministic', () => {
    const sorted = sortByDepth([
      node('b', 'ec2', [1, 0]),
      node('a', 'ec2', [0, 1]),
    ]);
    assert.deepEqual(ids(sorted), ['a', 'b']);
  });

  it('does not mutate the input', () => {
    const input = [node('b', 'ec2', [2, 2]), node('a', 'ec2', [0, 0])];
    const before = ids(input);
    sortByDepth(input);
    assert.deepEqual(ids(input), before);
  });

  it('sorts a small lesson-like scene', () => {
    const sorted = sortByDepth([
      node('ec2', 'ec2', [2, 2, 1], { parent: 'subnet' }),
      node('user', 'user', [-3, 0]),
      node('subnet', 'subnet', [1, 1, 0.5], { parent: 'vpc', size: [3, 3] }),
      node('igw', 'igw', [0, 2]),
      node('vpc', 'vpc', [0, 0], { size: [6, 6] }),
    ]);
    assert.deepEqual(ids(sorted), ['vpc', 'subnet', 'user', 'igw', 'ec2']);
  });
});
