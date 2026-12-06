/**
 * Edge routing and path maths. Pure functions only.
 *
 * Edges run along the iso grid axes (L-shaped: first along gx, then along gy) from node
 * centre to node centre, through any `via` nodes. Ends that touch a block are trimmed to the
 * edge of the block's pad, so lines and dots stop at the block instead of under it.
 */
import { TILE_H, TILE_W, project, type Point } from './iso.ts';
import { isPlateKind, type SceneEdge, type SceneNode } from './types.ts';

export interface GridPoint {
  gx: number;
  gy: number;
  z: number;
}

/** Screen length of one tile edge (≈ 35.8 px). */
export const TILE_EDGE = Math.hypot(TILE_W / 2, TILE_H / 2);
/** How much to trim at a block end: half a tile = the block pad's edge. */
export const BLOCK_TRIM = TILE_EDGE / 2;

/** Centre of a node's footprint at its base z. Expects z already resolved (withElevation). */
export function anchorOf(node: SceneNode): GridPoint {
  const [gx, gy, z = 0] = node.pos;
  const [w, d] = isPlateKind(node.kind) ? (node.size ?? [1, 1]) : [1, 1];
  return { gx: gx + w / 2, gy: gy + d / 2, z };
}

/** L-shaped route a → b along gx then gy. The corner keeps a's height. */
export function routeBetween(a: GridPoint, b: GridPoint): GridPoint[] {
  if (a.gx === b.gx || a.gy === b.gy) return [a, b];
  return [a, { gx: b.gx, gy: a.gy, z: a.z }, b];
}

export interface Waypoints {
  points: Point[];
  /** Index into `points` of each node the route passes through, in travel order. */
  nodeIndex: { id: string; index: number; block: boolean }[];
}

/** Screen polyline through the given nodes (in order), with corners. */
export function routeThrough(nodes: readonly SceneNode[]): Waypoints {
  const points: Point[] = [];
  const nodeIndex: Waypoints['nodeIndex'] = [];
  nodes.forEach((node, i) => {
    const here = anchorOf(node);
    if (i > 0) {
      const prev = anchorOf(nodes[i - 1]!);
      const leg = routeBetween(prev, here).slice(1, -1); // corners only
      for (const c of leg) points.push(project(c.gx, c.gy, c.z));
    }
    nodeIndex.push({ id: node.id, index: points.length, block: !isPlateKind(node.kind) });
    points.push(project(here.gx, here.gy, here.z));
  });
  return { points, nodeIndex };
}

/** Node ids an edge passes through, from → via… → to. */
export function edgeNodeIds(edge: SceneEdge): string[] {
  return [edge.from, ...(edge.via ?? []), edge.to];
}

/** Cumulative distance at every point (first = 0). */
export function cumulative(points: readonly Point[]): number[] {
  const out = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    out.push(out[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return out;
}

export function pathLength(points: readonly Point[]): number {
  return cumulative(points).at(-1) ?? 0;
}

/** Point at distance `dist` along the polyline (clamped to its ends). */
export function pointAt(points: readonly Point[], dist: number): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1 || dist <= 0) return points[0]!;
  const cum = cumulative(points);
  const total = cum.at(-1)!;
  if (dist >= total) return points.at(-1)!;
  let i = 1;
  while (cum[i]! < dist) i++;
  const a = points[i - 1]!;
  const b = points[i]!;
  const seg = cum[i]! - cum[i - 1]!;
  const t = seg === 0 ? 0 : (dist - cum[i - 1]!) / seg;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** The part of the polyline between distances `from` and `to`. */
export function slicePath(points: readonly Point[], from: number, to: number): Point[] {
  const cum = cumulative(points);
  const total = cum.at(-1) ?? 0;
  const start = Math.max(0, Math.min(from, total));
  const end = Math.max(start, Math.min(to, total));
  const out: Point[] = [pointAt(points, start)];
  for (let i = 0; i < points.length; i++) {
    if (cum[i]! > start && cum[i]! < end) out.push(points[i]!);
  }
  out.push(pointAt(points, end));
  return out;
}

/** SVG path data for a polyline. */
export function svgPathD(points: readonly Point[]): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${Math.round(p.x * 100) / 100 + 0} ${Math.round(p.y * 100) / 100 + 0}`)
    .join('');
}

export interface ResolvedPath {
  points: Point[];
  length: number;
  /** Distance along `points` where a blocked/dropped flow stops (= length if none). */
  stopDist: number;
}

/**
 * Screen path for an edge, in travel order, trimmed at block ends.
 * `reverse` walks it to → from (responses). Returns null if a node is missing.
 */
export function resolvePath(
  edge: SceneEdge,
  byId: ReadonlyMap<string, SceneNode>,
  opts: { reverse?: boolean; stopAt?: string } = {},
): ResolvedPath | null {
  const ids = edgeNodeIds(edge);
  if (opts.reverse) ids.reverse();
  const nodes = ids.map((id) => byId.get(id));
  if (nodes.some((n) => n === undefined)) return null;

  const { points: full, nodeIndex } = routeThrough(nodes as SceneNode[]);
  const cum = cumulative(full);
  const total = cum.at(-1) ?? 0;
  const first = nodeIndex[0]!;
  const last = nodeIndex.at(-1)!;
  const startTrim = first.block ? Math.min(BLOCK_TRIM, total / 2) : 0;
  const endTrim = last.block ? Math.min(BLOCK_TRIM, total / 2) : 0;
  const points = slicePath(full, startTrim, total - endTrim);
  const length = pathLength(points);

  let stopDist = length;
  if (opts.stopAt !== undefined) {
    const stop = nodeIndex.find((n) => n.id === opts.stopAt);
    if (stop) {
      const gap = stop.block ? BLOCK_TRIM : 0;
      stopDist = Math.max(0, Math.min(length, cum[stop.index]! - startTrim - gap));
    }
  }
  return { points, length, stopDist };
}
