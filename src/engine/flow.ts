/**
 * Flow-dot timing. Pure functions only.
 * One dot cycle is a progress value t ∈ [0, 1]; flowFrame(t) says where the dot is and how it
 * looks. The renderer only maps t → frame, so behaviour is testable without a browser.
 */
import type { FlowKind } from './types.ts';

export interface Frame {
  /** Distance along the path, px. */
  dist: number;
  opacity: number;
  scale: number;
  /** The dot has reached its stop node (blocked → red, dropped → grey). */
  hit: boolean;
}

/** Fractions of the cycle. */
export const PHASE = {
  /** request / response / event: travel ends here, then fade out. */
  travelEnd: 0.8,
  /** blocked / dropped: arrive at the stop node here. */
  stopArrive: 0.55,
  /** blocked: bounce-back finishes here, then hold + fade. */
  bounceEnd: 0.75,
  /** dropped: shrink + fade finishes here. */
  dropEnd: 0.85,
  fadeIn: 0.06,
} as const;

/** How far a blocked dot bounces back, px. */
export const BOUNCE_PX = 14;
/** Dot speed, px per second, and cycle-length limits, seconds. */
export const SPEED = 140;
export const MIN_CYCLE = 1.4;
export const MAX_CYCLE = 4;
/** Pause between repeats, seconds. */
export const REPEAT_GAP = 0.9;
/** Max dots on screen at once (performance on low-end devices). */
export const MAX_DOTS = 12;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Cycle length in seconds for a path of `length` px. */
export function cycleSeconds(length: number): number {
  return Math.min(MAX_CYCLE, Math.max(MIN_CYCLE, length / SPEED / PHASE.travelEnd));
}

export function flowFrame(kind: FlowKind, t: number, length: number, stopDist = length): Frame {
  const u = clamp01(t);
  const fadeIn = clamp01(u / PHASE.fadeIn);

  if (kind === 'blocked' || kind === 'dropped') {
    const stop = Math.max(0, Math.min(stopDist, length));
    if (u <= PHASE.stopArrive) {
      return { dist: easeInOut(u / PHASE.stopArrive) * stop, opacity: fadeIn, scale: 1, hit: false };
    }
    if (kind === 'dropped') {
      const p = clamp01((u - PHASE.stopArrive) / (PHASE.dropEnd - PHASE.stopArrive));
      return { dist: stop, opacity: 1 - p, scale: 1 - 0.6 * p, hit: true };
    }
    const bounce = Math.min(BOUNCE_PX, stop);
    if (u <= PHASE.bounceEnd) {
      const p = (u - PHASE.stopArrive) / (PHASE.bounceEnd - PHASE.stopArrive);
      return {
        dist: stop - bounce * easeOut(p),
        opacity: 1,
        scale: 1 + 0.45 * Math.sin(Math.PI * p),
        hit: true,
      };
    }
    const p = (u - PHASE.bounceEnd) / (1 - PHASE.bounceEnd);
    return { dist: stop - bounce, opacity: 1 - p, scale: 1, hit: true };
  }

  // request / response / event: travel the whole path, then fade out at the end.
  if (u <= PHASE.travelEnd) {
    return { dist: easeInOut(u / PHASE.travelEnd) * length, opacity: fadeIn, scale: 1, hit: false };
  }
  const p = (u - PHASE.travelEnd) / (1 - PHASE.travelEnd);
  return { dist: length, opacity: 1 - p, scale: 1, hit: false };
}

/**
 * The "settled" moment of a cycle: what to show when not animating
 * (reduced motion, no JavaScript, or before hydration).
 */
export function restT(kind: FlowKind): number {
  if (kind === 'blocked') return PHASE.bounceEnd;
  if (kind === 'dropped') return PHASE.stopArrive + 0.001;
  return PHASE.travelEnd;
}
