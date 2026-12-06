import { PrismShape } from './PrismShape.tsx';
import type { Point } from './iso.ts';
import type { Category } from './kinds.ts';
import type { Prism } from './shapes.ts';
import { quadCenter, roundedPath } from './shapes.ts';
import type { NodeState } from './types.ts';

interface BlockProps {
  id: string;
  clipId: string;
  prism: Prism;
  /** Full-tile footprint the block stands on (drawn as a soft pad). */
  pad: readonly Point[];
  category: Category;
  /** Short text used when there is no icon. */
  tag: string;
  /** 24×24 stroke-icon path data, drawn upright on the top face. */
  icon?: string | null;
  state: NodeState;
}

/** Icon size on the top face, px. */
const ICON = 15;

/** A service block: soft pad, rounded pastel prism, upright icon (or tag) on the top face. */
export function Block({ id, clipId, prism, pad, category, tag, icon, state }: Readonly<BlockProps>) {
  const top = quadCenter(prism.top);
  const x = Math.round((top.x - ICON / 2) * 100) / 100;
  const y = Math.round((top.y - ICON / 2) * 100) / 100;
  return (
    <g className="iso-block" data-node={id} data-category={category} data-state={state}>
      <path className="iso-block__pad" d={roundedPath(pad, 6)} />
      <PrismShape prism={prism} clipId={clipId} radius={7} />
      {icon ? (
        <path
          className="iso-block__icon"
          d={icon}
          transform={`translate(${x} ${y}) scale(${ICON / 24})`}
        />
      ) : (
        <text className="iso-block__tag" x={Math.round(top.x)} y={Math.round(top.y)}>
          {tag}
        </text>
      )}
    </g>
  );
}
