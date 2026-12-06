/**
 * Scene layout helpers. Pure functions only.
 *
 * Elevation rule: a node with an explicit z keeps it. A node without z sits on top of
 * its parent (parent base z + parent height), or on the ground (0) if it has no parent.
 */
import { BLOCK_H, PLATE_T } from './shapes.ts';
import { isPlateKind, type SceneNode } from './types.ts';

export function nodeHeight(node: SceneNode): number {
  return isPlateKind(node.kind) ? PLATE_T : BLOCK_H;
}

/** Base z for every node id. Missing parents count as ground; cycles are cut. */
export function resolveElevation(nodes: readonly SceneNode[]): Map<string, number> {
  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  const out = new Map<string, number>();

  const resolve = (node: SceneNode, visiting: Set<string>): number => {
    const known = out.get(node.id);
    if (known !== undefined) return known;

    let z = 0;
    const explicit = node.pos[2];
    if (explicit !== undefined) {
      z = explicit;
    } else if (node.parent !== undefined && !visiting.has(node.parent)) {
      const parent = byId.get(node.parent);
      if (parent) {
        visiting.add(node.id);
        z = resolve(parent, visiting) + nodeHeight(parent);
      }
    }
    out.set(node.id, z);
    return z;
  };

  for (const n of nodes) resolve(n, new Set([n.id]));
  return out;
}

/**
 * Only the shown nodes, with each `parent` re-pointed to the nearest shown ancestor
 * (or removed). A block whose subnet is hidden then rests on the VPC, or on the ground.
 */
export function visibleTree(nodes: readonly SceneNode[], isShown: (id: string) => boolean): SceneNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  return nodes
    .filter((n) => isShown(n.id))
    .map((n) => {
      const seen = new Set([n.id]);
      let p = n.parent;
      while (p !== undefined && !seen.has(p) && !isShown(p)) {
        seen.add(p);
        p = byId.get(p)?.parent;
      }
      const parent = p !== undefined && !seen.has(p) && byId.has(p) ? p : undefined;
      return parent === n.parent ? n : { ...n, parent };
    });
}

/** Copies of the nodes with z filled in by the elevation rule. */
export function withElevation(nodes: readonly SceneNode[]): SceneNode[] {
  const z = resolveElevation(nodes);
  return nodes.map((n) => ({ ...n, pos: [n.pos[0], n.pos[1], z.get(n.id) ?? 0] }));
}
