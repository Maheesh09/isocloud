import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LAYER_H,
  TILE_H,
  TILE_W,
  bounds,
  footprint,
  footprintCenter,
  project,
  toSvgPoints,
} from './iso.ts';

describe('project', () => {
  it('puts the grid origin at the screen origin', () => {
    assert.deepEqual(project(0, 0), { x: 0, y: 0 });
  });

  it('moves +gx down-right and +gy down-left by half a tile', () => {
    assert.deepEqual(project(1, 0), { x: TILE_W / 2, y: TILE_H / 2 });
    assert.deepEqual(project(0, 1), { x: -TILE_W / 2, y: TILE_H / 2 });
  });

  it('keeps points on the same gx + gy diagonal at the same screen y', () => {
    assert.equal(project(3, 1).y, project(1, 3).y);
    assert.equal(project(3, 1).y, project(2, 2).y);
  });

  it('lifts z straight up by LAYER_H per unit', () => {
    const ground = project(2, 1);
    const raised = project(2, 1, 3);
    assert.equal(raised.x, ground.x);
    assert.equal(raised.y, ground.y - 3 * LAYER_H);
  });

  it('defaults z to 0', () => {
    assert.deepEqual(project(4, 2), project(4, 2, 0));
  });

  it('handles fractional and negative coords', () => {
    assert.deepEqual(project(0.5, 0.5), { x: 0, y: TILE_H / 2 });
    assert.deepEqual(project(-1, 0), { x: -TILE_W / 2, y: -TILE_H / 2 });
  });
});

describe('footprint', () => {
  it('returns north, east, south, west corners of a 1×1 tile', () => {
    const [n, e, s, w] = footprint(0, 0);
    assert.deepEqual(n, { x: 0, y: 0 });
    assert.deepEqual(e, { x: TILE_W / 2, y: TILE_H / 2 });
    assert.deepEqual(s, { x: 0, y: TILE_H });
    assert.deepEqual(w, { x: -TILE_W / 2, y: TILE_H / 2 });
  });

  it('spans w tiles along gx and d tiles along gy', () => {
    const [n, e, s, w] = footprint(1, 2, 0, 3, 2);
    assert.deepEqual(n, project(1, 2));
    assert.deepEqual(e, project(4, 2));
    assert.deepEqual(s, project(4, 4));
    assert.deepEqual(w, project(1, 4));
  });

  it('lifts every corner by z', () => {
    const flat = footprint(0, 0, 0, 2, 2);
    const lifted = footprint(0, 0, 2, 2, 2);
    lifted.forEach((p, i) => {
      assert.equal(p.x, flat[i]!.x);
      assert.equal(p.y, flat[i]!.y - 2 * LAYER_H);
    });
  });
});

describe('footprintCenter', () => {
  it('is the middle of a 1×1 tile', () => {
    assert.deepEqual(footprintCenter(0, 0), { x: 0, y: TILE_H / 2 });
  });

  it('is the middle of a larger footprint', () => {
    assert.deepEqual(footprintCenter(0, 0, 0, 4, 2), project(2, 1));
  });
});

describe('toSvgPoints', () => {
  it('formats points for an SVG polygon', () => {
    assert.equal(toSvgPoints([{ x: 0, y: 0 }, { x: 32, y: 16.5 }]), '0,0 32,16.5');
  });

  it('rounds to 2 decimals and never prints -0', () => {
    assert.equal(toSvgPoints([{ x: 1 / 3, y: -0 }]), '0.33,0');
  });

  it('returns an empty string for no points', () => {
    assert.equal(toSvgPoints([]), '');
  });
});

describe('bounds', () => {
  it('wraps a tile footprint', () => {
    assert.deepEqual(bounds(footprint(0, 0)), {
      minX: -TILE_W / 2,
      minY: 0,
      maxX: TILE_W / 2,
      maxY: TILE_H,
      width: TILE_W,
      height: TILE_H,
    });
  });

  it('returns zeros for no points', () => {
    assert.deepEqual(bounds([]), { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 });
  });
});
