import './scene.css';
import { useId } from 'react';
import { NODE_ICONS } from '../components/nodes/icons.ts';
import { Block } from './Block.tsx';
import { EdgeLayer, type EdgeDraw } from './EdgeLayer.tsx';
import { FlowLayer, type DotSpec } from './FlowLayer.tsx';
import { Plate } from './Plate.tsx';
import { sortByDepth } from './depth.ts';
import { MAX_DOTS, cycleSeconds } from './flow.ts';
import { bounds, footprint, project } from './iso.ts';
import { KIND_META } from './kinds.ts';
import { pillBox, pillCorners, type PillBox } from './labels.ts';
import { visibleTree, withElevation } from './layout.ts';
import { edgeNodeIds, resolvePath } from './paths.ts';
import { blockPrism, platePrism, prismPoints, PLATE_T } from './shapes.ts';
import type { Flow, NodeState, SceneEdge, SceneNode } from './types.ts';

interface SceneProps {
  nodes: readonly SceneNode[];
  edges?: readonly SceneEdge[];
  /** Flows to animate (this step's). */
  flows?: readonly Flow[];
  /** State overrides by node id (default 'normal'). 'hidden' nodes are not drawn. */
  states?: Readonly<Record<string, NodeState>>;
  /** Text alternative for the whole picture. */
  label: string;
  paused?: boolean;
  /** Change to restart all flows from the beginning (replay). */
  runKey?: string | number;
}

/** Room around the drawing, px. */
const PAD = 16;
/** Largest on-screen zoom, so small scenes don't blow up to fill the stage. */
const MAX_SCALE = 1.4;
/** How far a plate label sits inside the plate's back-left edge, in tiles. */
const PLATE_LABEL_INSET = 0.35;
/** Block pad: full tile, very slightly inset. */
const PAD_INSET = 0.02;
/** Gap between dots of the same flow, as a fraction of a cycle. */
const DOT_SPACING = 0.2;

/**
 * Isometric scene. Draw order: plates → edges → flow dots → blocks → name pills.
 * Everything except the dots is static SVG; dots animate on the client.
 */
export function Scene({
  nodes,
  edges = [],
  flows = [],
  states = {},
  label,
  paused = false,
  runKey = 0,
}: Readonly<SceneProps>) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const domId = (id: string) => `iso${uid}-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const stateOf = (id: string): NodeState => states[id] ?? 'normal';

  const known = new Set(nodes.map((n) => n.id));
  const isShown = (id: string) => known.has(id) && stateOf(id) !== 'hidden';
  // Hidden nodes are removed; their children rest on the nearest shown ancestor.
  const placed = withElevation(visibleTree(nodes, isShown));
  const byId = new Map(placed.map((n) => [n.id, n] as const));
  const visible = sortByDepth(placed);
  // An edge is drawn when both ends are shown; hidden `via` nodes are skipped.
  const shownEdge = (e: SceneEdge): SceneEdge | null =>
    isShown(e.from) && isShown(e.to) ? { ...e, via: e.via?.filter(isShown) } : null;

  const items = visible.map((node) => {
    const [gx, gy, z = 0] = node.pos;
    const meta = KIND_META[node.kind];
    const state = stateOf(node.id);
    if (meta.category === null) {
      const [w, d] = node.size ?? [1, 1];
      return {
        node,
        state,
        plate: true as const,
        prism: platePrism(gx, gy, z, w, d),
        labelAt: project(gx + PLATE_LABEL_INSET, gy + d - PLATE_LABEL_INSET, z + PLATE_T),
      };
    }
    const s = 1 - 2 * PAD_INSET;
    const pad = footprint(gx + PAD_INSET, gy + PAD_INSET, z, s, s);
    return {
      node,
      state,
      plate: false as const,
      prism: blockPrism(gx, gy, z),
      pad,
      category: meta.category,
      tag: meta.tag,
      // Pill hangs under the pad's front (south) corner.
      pill: pillBox(pad[2], node.label, node.sublabel),
    };
  });
  const plates = items.filter((i) => i.plate);
  const blocks = items.filter((i) => !i.plate);

  // Edges: drawn when both ends are shown. Active = used by a flow this step.
  const activeEdges = new Set(flows.map((f) => f.edge));
  const edgeDraws: EdgeDraw[] = [];
  for (const e of edges) {
    const edge = shownEdge(e);
    if (!edge) continue;
    const path = resolvePath(edge, byId);
    if (path) edgeDraws.push({ id: edge.id, path, active: activeEdges.has(edge.id) });
  }

  // Flow dots: only on edges whose nodes are all present.
  const edgeById = new Map(edges.map((e) => [e.id, e] as const));
  const dots: DotSpec[] = [];
  flows.forEach((flow, fi) => {
    const raw = edgeById.get(flow.edge);
    const edge = raw ? shownEdge(raw) : null;
    if (!edge) return;
    const stopAt = flow.stopAt !== undefined && edgeNodeIds(edge).includes(flow.stopAt) ? flow.stopAt : undefined;
    const path = resolvePath(edge, byId, { reverse: flow.kind === 'response', stopAt });
    if (!path || path.length === 0) return;
    const cycle = cycleSeconds(path.length);
    const count = Math.max(1, flow.count ?? 1);
    for (let i = 0; i < count && dots.length < MAX_DOTS; i++) {
      dots.push({
        key: `${fi}-${i}`,
        kind: flow.kind,
        points: path.points,
        length: path.length,
        stopDist: path.stopDist,
        delay: (flow.delayMs ?? 0) / 1000 + i * DOT_SPACING * cycle,
        cycle,
      });
    }
  });

  const box = bounds([
    ...items.flatMap((i) =>
      i.plate ? prismPoints(i.prism) : [...prismPoints(i.prism), ...i.pad, ...pillCorners(i.pill)],
    ),
    ...edgeDraws.flatMap((e) => e.path.points),
  ]);
  const vb = [box.minX - PAD, box.minY - PAD, box.width + PAD * 2, box.height + PAD * 2].map((n) =>
    Math.round(n),
  );

  return (
    <svg
      className="iso-scene"
      viewBox={vb.join(' ')}
      // Fills its box (meet keeps the aspect), but never zooms past MAX_SCALE.
      // --ar (width / height) lets CSS size a pannable stage to use its full height.
      style={{
        maxWidth: Math.round(vb[2]! * MAX_SCALE),
        maxHeight: Math.round(vb[3]! * MAX_SCALE),
        ['--ar' as string]: (vb[2]! / Math.max(1, vb[3]!)).toFixed(3),
      }}
      role="img"
      aria-label={label}
    >
      <g className="iso-scene__plates">
        {plates.map((i) =>
          i.plate ? (
            <Plate
              key={i.node.id}
              id={i.node.id}
              clipId={domId(i.node.id)}
              kind={i.node.kind}
              prism={i.prism}
              label={i.node.label}
              sublabel={i.node.sublabel}
              labelAt={i.labelAt}
              state={i.state}
            />
          ) : null,
        )}
      </g>
      <EdgeLayer edges={edgeDraws} markerId={domId('arrow')} />
      {/* Dots sit under blocks: they vanish into a block they pass through and hide behind
          blocks they pass behind. They stop at pad edges, which blocks never cover. */}
      <FlowLayer key={runKey} dots={dots} paused={paused} />
      <g className="iso-scene__blocks">
        {blocks.map((i) =>
          i.plate ? null : (
            <Block
              key={i.node.id}
              id={i.node.id}
              clipId={domId(i.node.id)}
              prism={i.prism}
              pad={i.pad}
              category={i.category}
              tag={i.tag}
              icon={NODE_ICONS[i.node.kind]}
              state={i.state}
            />
          ),
        )}
      </g>
      {/* Name pills sit above every shape so nothing covers them. */}
      <g className="iso-scene__labels">
        {blocks.map((i) =>
          i.plate ? null : (
            <NamePill
              key={i.node.id}
              box={i.pill}
              label={i.node.label}
              sublabel={i.node.sublabel}
              state={i.state}
            />
          ),
        )}
      </g>
    </svg>
  );
}

function NamePill({
  box,
  label,
  sublabel,
  state,
}: Readonly<{ box: PillBox; label: string; sublabel?: string; state: NodeState }>) {
  return (
    <g className="iso-pill" data-state={state}>
      <rect
        className="iso-pill__bg"
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        rx={Math.min(box.height / 2, 9)}
      />
      <text className="iso-pill__label" x={box.cx} y={box.labelY}>
        {label}
      </text>
      {sublabel && box.subY !== undefined && (
        <text className="iso-pill__sub" x={box.cx} y={box.subY}>
          {sublabel}
        </text>
      )}
    </g>
  );
}
