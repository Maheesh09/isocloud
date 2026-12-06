import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { project } from './iso.ts';
import {
  BLOCK_TRIM,
  TILE_EDGE,
  anchorOf,
  cumulative,
  edgeNodeIds,
  pathLength,
  pointAt,
  resolvePath,
  routeBetween,
  routeThrough,
  slicePath,
  svgPathD,
} from './paths.ts';
import type { NodeKind, SceneNode } from './types.ts';

function node(id: string, kind: NodeKind, pos: SceneNode['pos'], size?: [number, number]): SceneNode {
  return { id, kind, label: id, pos, size };
}
const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

describe('anchorOf', () => {
  it('is the centre of a block tile at its base z', () => {
    assert.deepEqual(anchorOf(node('e', 'ec2', [2, 3, 1])), { gx: 2.5, gy: 3.5, z: 1 });
  });
  it('is the centre of a plate footprint', () => {
    assert.deepEqual(anchorOf(node('v', 'vpc', [0, 0, 0], [6, 4])), { gx: 3, gy: 2, z: 0 });
  });
  it('defaults z to 0', () => {
    assert.equal(anchorOf(node('e', 'ec2', [0, 0])).z, 0);
  });
});

describe('routeBetween', () => {
  it('is straight when aligned on an axis', () => {
    const a = { gx: 0, gy: 0, z: 0 };
    const b = { gx: 3, gy: 0, z: 0 };
    assert.deepEqual(routeBetween(a, b), [a, b]);
  });
  it('bends once: along gx first, then gy', () => {
    const a = { gx: 0, gy: 0, z: 1 };
    const b = { gx: 3, gy: 2, z: 0 };
    assert.deepEqual(routeBetween(a, b), [a, { gx: 3, gy: 0, z: 1 }, b]);
  });
});

describe('routeThrough', () => {
  it('records where each node sits in the polyline', () => {
    const r = routeThrough([node('a', 'user', [0, 0]), node('b', 'igw', [3, 0]), node('c', 'ec2', [3, 2])]);
    assert.equal(r.points.length, 3);
    assert.deepEqual(r.nodeIndex.map((n) => n.index), [0, 1, 2]);
  });
  it('inserts corners between nodes', () => {
    const r = routeThrough([node('a', 'user', [0, 0]), node('c', 'ec2', [3, 2])]);
    assert.equal(r.points.length, 3);
    assert.deepEqual(r.points[1], project(3.5, 0.5, 0));
    assert.deepEqual(r.nodeIndex.map((n) => n.index), [0, 2]);
  });
  it('marks plates as non-blocks', () => {
    const r = routeThrough([node('a', 'user', [0, 0]), node('s', 'subnet', [0, 3], [2, 2])]);
    assert.deepEqual(r.nodeIndex.map((n) => n.block), [true, false]);
  });
});

describe('edgeNodeIds', () => {
  it('lists from, via…, to', () => {
    assert.deepEqual(edgeNodeIds({ id: 'e', from: 'a', to: 'c', via: ['b'] }), ['a', 'b', 'c']);
    assert.deepEqual(edgeNodeIds({ id: 'e', from: 'a', to: 'c' }), ['a', 'c']);
  });
});

describe('polyline maths', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 30, y: 0 },
    { x: 30, y: 40 },
  ];
  it('cumulative / pathLength', () => {
    assert.deepEqual(cumulative(pts), [0, 30, 70]);
    assert.equal(pathLength(pts), 70);
    assert.equal(pathLength([]), 0);
  });
  it('pointAt walks segments and clamps', () => {
    assert.deepEqual(pointAt(pts, 15), { x: 15, y: 0 });
    assert.deepEqual(pointAt(pts, 50), { x: 30, y: 20 });
    assert.deepEqual(pointAt(pts, -5), { x: 0, y: 0 });
    assert.deepEqual(pointAt(pts, 999), { x: 30, y: 40 });
  });
  it('slicePath keeps inner corners', () => {
    assert.deepEqual(slicePath(pts, 10, 60), [
      { x: 10, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 30 },
    ]);
  });
  it('svgPathD formats a polyline', () => {
    assert.equal(svgPathD(pts), 'M0 0L30 0L30 40');
  });
});

describe('resolvePath', () => {
  const user = node('user', 'user', [0, 0]);
  const igw = node('igw', 'igw', [4, 0]);
  const ec2 = node('ec2', 'ec2', [8, 0]);
  const byId = new Map([user, igw, ec2].map((n) => [n.id, n]));
  const edge = { id: 'e', from: 'user', to: 'ec2', via: ['igw'] };
  const untrimmed = 8 * TILE_EDGE;

  it('trims both block ends to the pad edge', () => {
    const p = resolvePath(edge, byId)!;
    close(p.length, untrimmed - 2 * BLOCK_TRIM);
    assert.equal(p.stopDist, p.length);
  });

  it('stops a blocked flow at the pad edge before the stop node', () => {
    const p = resolvePath(edge, byId, { stopAt: 'igw' })!;
    close(p.stopDist, 4 * TILE_EDGE - BLOCK_TRIM - BLOCK_TRIM);
  });

  it('can run in reverse for responses', () => {
    const fwd = resolvePath(edge, byId)!;
    const rev = resolvePath(edge, byId, { reverse: true })!;
    close(rev.points[0]!.x, fwd.points.at(-1)!.x);
    close(rev.points[0]!.y, fwd.points.at(-1)!.y);
    close(rev.points.at(-1)!.x, fwd.points[0]!.x);
    close(rev.points.at(-1)!.y, fwd.points[0]!.y);
  });

  it('ignores an unknown stop node', () => {
    const p = resolvePath(edge, byId, { stopAt: 'nope' })!;
    assert.equal(p.stopDist, p.length);
  });

  it('returns null when a node is missing', () => {
    assert.equal(resolvePath({ id: 'x', from: 'user', to: 'ghost' }, byId), null);
  });

  it('does not trim plate ends', () => {
    const subnet = node('subnet', 'subnet', [0, 4], [2, 2]);
    const map = new Map([user, subnet].map((n) => [n.id, n]));
    const p = resolvePath({ id: 'e', from: 'user', to: 'subnet' }, map)!;
    // user centre (0.5,0.5) → corner (1,0.5) → subnet centre (1,5): 0.5 + 4.5 tiles
    close(p.length, 5 * TILE_EDGE - BLOCK_TRIM);
  });
});
