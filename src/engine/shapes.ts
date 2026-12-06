/**
 * Isometric prism geometry for blocks and plates. Pure functions only.
 * Heights are in z units (1 z = LAYER_H px on screen).
 */
import { footprint, type Point } from './iso.ts';

/** Plate slab thickness. */
export const PLATE_T = 0.5;
/** Block height. */
export const BLOCK_H = 2.4;
/** Gap between a block and its tile edge, as a fraction of a tile. */
export const BLOCK_INSET = 0.14;

/** The three visible faces of a box seen from the front (south). */
export interface Prism {
  top: [Point, Point, Point, Point];   // north, east, south, west
  left: [Point, Point, Point, Point];  // west-top, south-top, south-bottom, west-bottom
  right: [Point, Point, Point, Point]; // south-top, east-top, east-bottom, south-bottom
}

/** Box with a w × d footprint at (gx, gy), base at z, height h. */
export function prism(gx: number, gy: number, z: number, w: number, d: number, h: number): Prism {
  const [nT, eT, sT, wT] = footprint(gx, gy, z + h, w, d);
  const [, eB, sB, wB] = footprint(gx, gy, z, w, d);
  return {
    top: [nT, eT, sT, wT],
    left: [wT, sT, sB, wB],
    right: [sT, eT, eB, sB],
  };
}

/** A service block: one tile, inset from its edges. */
export function blockPrism(gx: number, gy: number, z: number, h = BLOCK_H, inset = BLOCK_INSET): Prism {
  const s = 1 - 2 * inset;
  return prism(gx + inset, gy + inset, z, s, s, h);
}

/** A container plate: w × d tiles, thin. */
export function platePrism(gx: number, gy: number, z: number, w: number, d: number, t = PLATE_T): Prism {
  return prism(gx, gy, z, w, d, t);
}

export function prismPoints(p: Prism): Point[] {
  return [...p.top, ...p.left, ...p.right];
}

/** Centre of a quad (average of its corners). */
export function quadCenter(q: readonly [Point, Point, Point, Point]): Point {
  return {
    x: (q[0].x + q[1].x + q[2].x + q[3].x) / 4,
    y: (q[0].y + q[1].y + q[2].y + q[3].y) / 4,
  };
}

/** Outer outline of a prism: north-top, east-top, east-bottom, south-bottom, west-bottom, west-top. */
export function silhouette(p: Prism): [Point, Point, Point, Point, Point, Point] {
  return [p.top[0], p.top[1], p.right[2], p.right[3], p.left[3], p.left[0]];
}

/** The inner edges a viewer sees: top face front edges + the front vertical edge. */
export function innerEdgesPath(p: Prism): string {
  const [, eT, sT, wT] = p.top;
  const sB = p.left[2];
  return `M${fmt(wT.x)} ${fmt(wT.y)}L${fmt(sT.x)} ${fmt(sT.y)}L${fmt(eT.x)} ${fmt(eT.y)}M${fmt(sT.x)} ${fmt(sT.y)}L${fmt(sB.x)} ${fmt(sB.y)}`;
}

/**
 * Closed SVG path through `points` with every corner rounded by up to `r` px
 * (never more than half of either adjacent edge).
 */
export function roundedPath(points: readonly Point[], r: number): string {
  const n = points.length;
  if (n < 3) return '';
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    const prev = points[(i - 1 + n) % n]!;
    const next = points[(i + 1) % n]!;
    const a = towards(p, prev, r);
    const b = towards(p, next, r);
    d += `${i === 0 ? 'M' : 'L'}${fmt(a.x)} ${fmt(a.y)}Q${fmt(p.x)} ${fmt(p.y)} ${fmt(b.x)} ${fmt(b.y)}`;
  }
  return d + 'Z';
}

/** Point on segment p→q at distance min(r, |pq| / 2) from p. */
function towards(p: Point, q: Point, r: number): Point {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return p;
  const t = Math.min(r, len / 2) / len;
  return { x: p.x + dx * t, y: p.y + dy * t };
}

const A = 2 / Math.sqrt(5);
const B = 1 / Math.sqrt(5);

/**
 * SVG transform that lays text flat on a top face, anchored at `origin`.
 * 'gx'  reads down-right along +gx (text "down" points to +gy).
 * '-gy' reads up-right along -gy (text "down" points to +gx).
 */
export function flatText(origin: Point, axis: 'gx' | '-gy'): string {
  const m = axis === 'gx' ? [A, B, -A, B] : [A, -B, A, B];
  return `matrix(${m.map(fmt3).join(' ')} ${fmt3(origin.x)} ${fmt3(origin.y)})`;
}

/** Round to 2 decimals, normalise -0. */
export function fmt(n: number): number {
  return Math.round(n * 100) / 100 + 0;
}

function fmt3(n: number): number {
  return Math.round(n * 1000) / 1000 + 0;
}
