import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nodeHeight, resolveElevation, withElevation } from './layout.ts';
import { BLOCK_H, PLATE_T } from './shapes.ts';
import type { NodeKind, SceneNode } from './types.ts';

function node(id: string, kind: NodeKind, pos: SceneNode['pos'], parent?: string): SceneNode {
  return { id, kind, label: id, pos, parent };
}

describe('nodeHeight', () => {
  it('uses PLATE_T for plates and BLOCK_H for blocks', () => {
    assert.equal(nodeHeight(node('v', 'vpc', [0, 0])), PLATE_T);
    assert.equal(nodeHeight(node('e', 'ec2', [0, 0])), BLOCK_H);
  });
});

describe('resolveElevation', () => {
  it('stacks children on top of their parents', () => {
    const z = resolveElevation([
      node('ec2', 'ec2', [2, 2], 'subnet'),
      node('subnet', 'subnet', [1, 1], 'vpc'),
      node('vpc', 'vpc', [0, 0]),
    ]);
    assert.equal(z.get('vpc'), 0);
    assert.equal(z.get('subnet'), PLATE_T);
    assert.equal(z.get('ec2'), PLATE_T * 2);
  });

  it('keeps an explicit z, and children build on it', () => {
    const z = resolveElevation([
      node('vpc', 'vpc', [0, 0, 3]),
      node('subnet', 'subnet', [1, 1], 'vpc'),
    ]);
    assert.equal(z.get('vpc'), 3);
    assert.equal(z.get('subnet'), 3 + PLATE_T);
  });

  it('can stack a block on a block', () => {
    const z = resolveElevation([node('a', 'ec2', [0, 0]), node('b', 'ebs', [0, 0], 'a')]);
    assert.equal(z.get('b'), BLOCK_H);
  });

  it('treats a missing parent as the ground', () => {
    const z = resolveElevation([node('ec2', 'ec2', [0, 0], 'nope')]);
    assert.equal(z.get('ec2'), 0);
  });

  it('survives a parent cycle', () => {
    const z = resolveElevation([node('a', 'vpc', [0, 0], 'b'), node('b', 'vpc', [0, 0], 'a')]);
    assert.equal(z.size, 2);
    for (const v of z.values()) assert.ok(Number.isFinite(v));
  });
});

describe('withElevation', () => {
  it('fills z without mutating the input', () => {
    const input = [node('vpc', 'vpc', [0, 0]), node('s', 'subnet', [1, 1], 'vpc')];
    const out = withElevation(input);
    assert.deepEqual(out[1]!.pos, [1, 1, PLATE_T]);
    assert.equal(input[1]!.pos.length, 2);
  });
});
