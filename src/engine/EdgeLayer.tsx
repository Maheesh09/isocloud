import { svgPathD, type ResolvedPath } from './paths.ts';

export interface EdgeDraw {
  id: string;
  path: ResolvedPath;
  /** Used by a flow in the current step: drawn stronger. */
  active: boolean;
}

/** Static edge lines (iso-routed, trimmed at blocks) with an arrowhead at the `to` end. */
export function EdgeLayer({ edges, markerId }: Readonly<{ edges: EdgeDraw[]; markerId: string }>) {
  return (
    <g className="iso-edges-layer">
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path className="iso-edge__arrow" d="M1 1 9 5 1 9Z" />
        </marker>
      </defs>
      {edges.map((e) => (
        <path
          key={e.id}
          className="iso-edge"
          data-edge={e.id}
          data-active={e.active ? 'true' : undefined}
          d={svgPathD(e.path.points)}
          markerEnd={`url(#${markerId})`}
        />
      ))}
    </g>
  );
}
