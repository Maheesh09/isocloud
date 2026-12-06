import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LAYER_H, footprint, project } from './iso.ts';
import {
  BLOCK_H,
  BLOCK_INSET,
  PLATE_T,
  blockPrism,
  flatText,
  innerEdgesPath,
  platePrism,
  prism,
  prismPoints,
  quadCenter,
  roundedPath,
  silhouette,
} from './shapes.ts';

describe('prism', () => {
  const p = prism(0, 0, 0, 2, 1, 1);

  it('puts the top face at z + h', () => {
    assert.deepEqual(p.top, footprint(0, 0, 1, 2, 1));
  });

  it('builds the left face from the west and south edges', () => {
    const [, , sB, wB] = footprint(0, 0, 0, 2, 1);
    const [, , sT, wT] = footprint(0, 0, 1, 2, 1);
    assert.deepEqual(p.left, [wT, sT, sB, wB]);
  });

  it('builds the right face from the south and east edges', () => {
    const [, eB, sB] = footprint(0, 0, 0, 2, 1);
    const [, eT, sT] = footprint(0, 0, 1, 2, 1);
    assert.deepEqual(p.right, [sT, eT, eB, sB]);
  });

  it('makes side faces exactly h * LAYER_H tall', () => {
    assert.equal(p.left[3].y - p.left[0].y, LAYER_H);
    assert.equal(p.right[2].y - p.right[1].y, LAYER_H);
  });

  it('returns all 12 corners from prismPoints', () => {
    assert.equal(prismPoints(p).length, 12);
  });
});

describe('blockPrism', () => {
  it('insets the block inside its tile and uses BLOCK_H', () => {
    const b = blockPrism(2, 3, 1);
    const s = 1 - 2 * BLOCK_INSET;
    assert.deepEqual(b, prism(2 + BLOCK_INSET, 3 + BLOCK_INSET, 1, s, s, BLOCK_H));
  });
});

describe('platePrism', () => {
  it('spans w × d tiles with PLATE_T thickness', () => {
    assert.deepEqual(platePrism(0, 0, 0, 4, 3), prism(0, 0, 0, 4, 3, PLATE_T));
  });
});

describe('quadCenter', () => {
  it('is the tile centre for a flat footprint', () => {
    assert.deepEqual(quadCenter(footprint(0, 0)), project(0.5, 0.5));
  });
});

describe('flatText', () => {
  it("'gx' maps text x to the +gx screen direction", () => {
    assert.equal(flatText({ x: 10, y: -5 }, 'gx'), 'matrix(0.894 0.447 -0.894 0.447 10 -5)');
  });

  it("'-gy' maps text x up-right and text y to +gx", () => {
    assert.equal(flatText({ x: 0, y: 0 }, '-gy'), 'matrix(0.894 -0.447 0.894 0.447 0 0)');
  });
});

describe('silhouette', () => {
  it('walks the six outer corners in order', () => {
    const p = prism(0, 0, 0, 1, 1, 1);
    assert.deepEqual(silhouette(p), [p.top[0], p.top[1], p.right[2], p.right[3], p.left[3], p.left[0]]);
  });
});

describe('innerEdgesPath', () => {
  it('draws west-top → south-top → east-top, then the front vertical edge', () => {
    const p = prism(0, 0, 0, 1, 1, 1);
    // footprint(0,0) at z=1: n(0,-16) e(32,0) s(0,16) w(-32,0); south-bottom (0,32)
    assert.equal(innerEdgesPath(p), 'M-32 0L0 16L32 0M0 16L0 32');
  });
});

describe('roundedPath', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];

  it('rounds each corner with a quadratic curve and closes the path', () => {
    assert.equal(
      roundedPath(square, 2),
      'M0 2Q0 0 2 0L8 0Q10 0 10 2L10 8Q10 10 8 10L2 10Q0 10 0 8Z',
    );
  });

  it('never rounds more than half an edge', () => {
    assert.equal(
      roundedPath(square, 100),
      'M0 5Q0 0 5 0L5 0Q10 0 10 5L10 5Q10 10 5 10L5 10Q0 10 0 5Z',
    );
  });

  it('returns an empty string for fewer than 3 points', () => {
    assert.equal(roundedPath(square.slice(0, 2), 2), '');
  });
});
