import { PrismShape } from './PrismShape.tsx';
import type { Point } from './iso.ts';
import type { Prism } from './shapes.ts';
import { flatText } from './shapes.ts';
import type { NodeKind, NodeState } from './types.ts';

interface PlateProps {
  id: string;
  clipId: string;
  kind: NodeKind;
  prism: Prism;
  label: string;
  sublabel?: string;
  /** Where the label starts: on the top face, just inside the back-left edge. */
  labelAt: Point;
  state: NodeState;
}

/** A container plate: a thin rounded slab with its label printed flat along the back-left edge. */
export function Plate({ id, clipId, kind, prism, label, sublabel, labelAt, state }: Readonly<PlateProps>) {
  return (
    <g className="iso-plate" data-node={id} data-kind={kind} data-state={state}>
      <PrismShape prism={prism} clipId={clipId} radius={10} />
      <text className="iso-plate__label" transform={flatText(labelAt, '-gy')}>
        {label}
        {sublabel && (
          <tspan className="iso-plate__sublabel" x="0" dy="12">
            {sublabel}
          </tspan>
        )}
      </text>
    </g>
  );
}
