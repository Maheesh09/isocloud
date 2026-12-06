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
  tag: string;
  state: NodeState;
}

/** A service block: soft pad, rounded pastel prism, upright tag on the top face. */
export function Block({ id, clipId, prism, pad, category, tag, state }: Readonly<BlockProps>) {
  const top = quadCenter(prism.top);
  return (
    <g className="iso-block" data-node={id} data-category={category} data-state={state}>
      <path className="iso-block__pad" d={roundedPath(pad, 6)} />
      <PrismShape prism={prism} clipId={clipId} radius={7} />
      <text className="iso-block__tag" x={Math.round(top.x)} y={Math.round(top.y)}>
        {tag}
      </text>
    </g>
  );
}
