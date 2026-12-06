import './scene.css';
import { useId } from 'react';
import { Block } from './Block.tsx';
import { Plate } from './Plate.tsx';
import { sortByDepth } from './depth.ts';
import { bounds, footprint, project } from './iso.ts';
import { KIND_META } from './kinds.ts';
import { pillBox, pillCorners, type PillBox } from './labels.ts';
import { withElevation } from './layout.ts';
import { blockPrism, platePrism, prismPoints, PLATE_T } from './shapes.ts';
import type { NodeState, SceneNode } from './types.ts';

interface SceneProps {
  nodes: readonly SceneNode[];
  /** State overrides by node id (default 'normal'). 'hidden' nodes are not drawn. */
  states?: Readonly<Record<string, NodeState>>;
  /** Text alternative for the whole picture. */
  label: string;
}

/** Room around the drawing, px. */
const PAD = 16;
/** Largest on-screen zoom, so small scenes don't blow up to fill the stage. */
const MAX_SCALE = 1.4;
/** How far a plate label sits inside the plate's back-left edge, in tiles. */
const PLATE_LABEL_INSET = 0.35;
/** Block pad: full tile, very slightly inset. */
const PAD_INSET = 0.02;

/** Static isometric scene: plates and blocks, depth-sorted, with name pills above everything. */
export function Scene({ nodes, states = {}, label }: Readonly<SceneProps>) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = (id: string) => `iso${uid}-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const visible = sortByDepth(withElevation(nodes)).filter(
    (n) => (states[n.id] ?? 'normal') !== 'hidden',
  );

  const items = visible.map((node) => {
    const [gx, gy, z = 0] = node.pos;
    const meta = KIND_META[node.kind];
    const state = states[node.id] ?? 'normal';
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
    const prism = blockPrism(gx, gy, z);
    return {
      node,
      state,
      plate: false as const,
      prism,
      pad,
      category: meta.category,
      tag: meta.tag,
      // Pill hangs under the pad's front (south) corner.
      pill: pillBox(pad[2], node.label, node.sublabel),
    };
  });

  const box = bounds(
    items.flatMap((i) => (i.plate ? prismPoints(i.prism) : [...prismPoints(i.prism), ...i.pad, ...pillCorners(i.pill)])),
  );
  const vb = [box.minX - PAD, box.minY - PAD, box.width + PAD * 2, box.height + PAD * 2].map((n) =>
    Math.round(n),
  );

  return (
    <svg
      className="iso-scene"
      viewBox={vb.join(' ')}
      width={Math.round(vb[2]! * MAX_SCALE)}
      height={Math.round(vb[3]! * MAX_SCALE)}
      role="img"
      aria-label={label}
    >
      <g className="iso-scene__shapes">
        {items.map((i) =>
          i.plate ? (
            <Plate
              key={i.node.id}
              id={i.node.id}
              clipId={clipId(i.node.id)}
              kind={i.node.kind}
              prism={i.prism}
              label={i.node.label}
              sublabel={i.node.sublabel}
              labelAt={i.labelAt}
              state={i.state}
            />
          ) : (
            <Block
              key={i.node.id}
              id={i.node.id}
              clipId={clipId(i.node.id)}
              prism={i.prism}
              pad={i.pad}
              category={i.category}
              tag={i.tag}
              state={i.state}
            />
          ),
        )}
      </g>
      {/* Name pills sit above every shape so nothing covers them. */}
      <g className="iso-scene__labels">
        {items.map((i) =>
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
