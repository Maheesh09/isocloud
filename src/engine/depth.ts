/**
 * Depth sorting (painter's algorithm) for scene nodes. Pure functions only.
 *
 * Draw order:
 *  1. Plates before blocks. Plates are flat slabs everything else sits on.
 *  2. Plates: outer before inner (nesting depth), then lower z, then back-to-front (gx + gy).
 *  3. Blocks: back-to-front by gx + gy, then lower z first (stacked blocks).
 *  Ties fall back to id so the order is deterministic.
 */
import { isPlateKind, type SceneNode } from './types.ts';

/** Number of ancestors via `parent`. Missing parents end the chain; cycles are cut. */
export function nestingDepth(node: SceneNode, byId: ReadonlyMap<string, SceneNode>): number {
  let depth = 0;
  const seen = new Set<string>([node.id]);
  let parentId = node.parent;
  while (parentId !== undefined && !seen.has(parentId)) {
    const parent = byId.get(parentId);
    if (!parent) break;
    seen.add(parentId);
    depth += 1;
    parentId = parent.parent;
  }
  return depth;
}

/** Returns a new array in draw order (first = drawn first = furthest back). */
export function sortByDepth(nodes: readonly SceneNode[]): SceneNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  const keyed = nodes.map((node) => {
    const [gx, gy, z = 0] = node.pos;
    const plate = isPlateKind(node.kind);
    return {
      node,
      plate,
      nesting: plate ? nestingDepth(node, byId) : 0,
      diagonal: gx + gy,
      z,
    };
  });

  keyed.sort((a, b) => {
    if (a.plate !== b.plate) return a.plate ? -1 : 1;
    if (a.plate) {
      return (
        a.nesting - b.nesting ||
        a.z - b.z ||
        a.diagonal - b.diagonal ||
        compareIds(a.node.id, b.node.id)
      );
    }
    return a.diagonal - b.diagonal || a.z - b.z || compareIds(a.node.id, b.node.id);
  });

  return keyed.map((k) => k.node);
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
