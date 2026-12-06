/**
 * Name-pill geometry for block labels. Pure functions only.
 * Labels use the mono font, so width can be estimated from character count
 * at build time (no DOM measuring needed).
 */
import type { Point } from './iso.ts';

export const PILL = {
  labelSize: 10,     // px
  subSize: 8.5,      // px
  charW: 0.64,       // mono advance width, in em (Martian Mono ≈ 0.62–0.64)
  padX: 8,
  padY: 5,
  lineGap: 3,
  offset: 8,         // gap between the anchor and the top of the pill
} as const;

export interface PillBox {
  x: number;        // left
  y: number;        // top
  width: number;
  height: number;
  cx: number;       // horizontal centre (text anchor)
  labelY: number;   // baseline-centre of the main line
  subY?: number;    // baseline-centre of the sublabel line
}

export function textWidth(text: string, size: number): number {
  return [...text].length * size * PILL.charW;
}

/** A pill centred under `anchor` (usually a block's front-bottom corner). */
export function pillBox(anchor: Point, label: string, sublabel?: string): PillBox {
  const hasSub = sublabel !== undefined && sublabel !== '';
  const inner = Math.max(
    textWidth(label, PILL.labelSize),
    hasSub ? textWidth(sublabel, PILL.subSize) : 0,
  );
  const width = Math.ceil(inner + PILL.padX * 2);
  const linesH = PILL.labelSize + (hasSub ? PILL.lineGap + PILL.subSize : 0);
  const height = Math.ceil(linesH + PILL.padY * 2);
  const y = anchor.y + PILL.offset;
  const labelY = y + PILL.padY + PILL.labelSize / 2;
  return {
    x: anchor.x - width / 2,
    y,
    width,
    height,
    cx: anchor.x,
    labelY,
    subY: hasSub ? labelY + PILL.labelSize / 2 + PILL.lineGap + PILL.subSize / 2 : undefined,
  };
}

export function pillCorners(b: PillBox): Point[] {
  return [
    { x: b.x, y: b.y },
    { x: b.x + b.width, y: b.y + b.height },
  ];
}
