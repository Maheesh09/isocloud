import { toSvgPoints } from './iso.ts';
import type { Prism } from './shapes.ts';
import { innerEdgesPath, roundedPath, silhouette } from './shapes.ts';

interface PrismShapeProps {
  prism: Prism;
  /** Unique id for the clip path (must be unique in the document). */
  clipId: string;
  /** Corner radius of the outer outline, px. */
  radius: number;
}

/**
 * A rounded isometric box: faces are clipped to a rounded silhouette,
 * then inner edges and the outline are stroked on top.
 * Classes: .iso-face--left/right/top, .iso-edges, .iso-outline (styled in scene.css).
 */
export function PrismShape({ prism, clipId, radius }: Readonly<PrismShapeProps>) {
  const outline = roundedPath(silhouette(prism), radius);
  return (
    <>
      <clipPath id={clipId}>
        <path d={outline} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <polygon className="iso-face--left" points={toSvgPoints(prism.left)} />
        <polygon className="iso-face--right" points={toSvgPoints(prism.right)} />
        <polygon className="iso-face--top" points={toSvgPoints(prism.top)} />
      </g>
      <path className="iso-edges" d={innerEdgesPath(prism)} />
      <path className="iso-outline" d={outline} />
    </>
  );
}
