/**
 * Isometric projection (2:1 "pixel" isometric). Pure functions only.
 *
 * Grid axes: +gx runs down-right on screen, +gy runs down-left, +z runs straight up.
 * A tile at (gx, gy) has its top (north) corner at project(gx, gy).
 * TILE_W : TILE_H = 2 : 1 — matches the stage grid in LessonLayout.
 */

export const TILE_W = 64;
export const TILE_H = 32;
/** Screen height of one z unit. */
export const LAYER_H = 16;

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/** Grid coords → screen coords (PLAN §5.1). */
export function project(gx: number, gy: number, z = 0): Point {
  return {
    x: ((gx - gy) * TILE_W) / 2,
    y: ((gx + gy) * TILE_H) / 2 - z * LAYER_H,
  };
}

/** Screen centre of a w × d footprint whose north corner is at (gx, gy). */
export function footprintCenter(gx: number, gy: number, z = 0, w = 1, d = 1): Point {
  return project(gx + w / 2, gy + d / 2, z);
}

/**
 * The four screen corners of a w × d footprint at height z,
 * in drawing order: north (top), east (right), south (bottom), west (left).
 */
export function footprint(
  gx: number,
  gy: number,
  z = 0,
  w = 1,
  d = 1,
): [north: Point, east: Point, south: Point, west: Point] {
  return [
    project(gx, gy, z),
    project(gx + w, gy, z),
    project(gx + w, gy + d, z),
    project(gx, gy + d, z),
  ];
}

/** Points → SVG `points` attribute ("x,y x,y …"). */
export function toSvgPoints(points: readonly Point[]): string {
  return points.map((p) => `${round(p.x)},${round(p.y)}`).join(' ');
}

/** Axis-aligned bounding box of a set of points. Empty input → all zeros. */
export function bounds(points: readonly Point[]): Bounds {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const { x, y } of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/** Round to 2 decimals and normalise -0 → 0 so SVG output is stable. */
function round(n: number): number {
  return Math.round(n * 100) / 100 + 0;
}
