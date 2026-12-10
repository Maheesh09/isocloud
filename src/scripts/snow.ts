/**
 * Snowfall: a quiet seasonal effect. Pure functions + a tiny DOM helper.
 *
 * The user's choice ('on' | 'off') is stored in localStorage under SNOW_KEY. With no saved
 * choice, snow is on in December and January only. It never runs for people who ask their
 * device for reduced motion, whatever the saved choice.
 *
 * Flakes are plain elements animated with CSS transforms (no canvas, no per-frame JavaScript),
 * so the browser does the work on the compositor and pauses it in background tabs.
 */

export type SnowPref = 'on' | 'off';

export const SNOW_KEY = 'isocloud:snow';

/** Months (0-based) when snow is on by default: December and January. */
const SNOW_MONTHS = new Set([11, 0]);

export function parseSnowPref(value: unknown): SnowPref | null {
  return value === 'on' || value === 'off' ? value : null;
}

/** The choice to use: the saved one, else on in December/January and off otherwise. */
export function resolveSnow(saved: SnowPref | null, now: Date): SnowPref {
  if (saved) return saved;
  return SNOW_MONTHS.has(now.getMonth()) ? 'on' : 'off';
}

/** How many flakes for a viewport width: sparse on purpose (one per ~48px, 16 to 42). */
export function flakeCount(viewportWidth: number): number {
  return Math.round(Math.min(42, Math.max(16, viewportWidth / 48)));
}

export interface Flake {
  /** Horizontal start, % of the viewport width. */
  left: number;
  /** Diameter in px. */
  size: number;
  opacity: number;
  /** Seconds for one fall from top to bottom. */
  fall: number;
  /** Negative start offset in seconds, so the screen is already gently snowing on load. */
  delay: number;
  /** Side-to-side sway in px, and how long one sway takes. */
  drift: number;
  sway: number;
  /** Soft-focus flakes read as further away. */
  blur: boolean;
}

/**
 * Make `count` flakes. `rand` returns numbers in [0, 1) (Math.random in the browser,
 * a seeded generator in tests). Small flakes fall slower and fainter, like distant ones.
 */
export function makeFlakes(count: number, rand: () => number = Math.random): Flake[] {
  const between = (a: number, b: number) => a + (b - a) * rand();
  return Array.from({ length: count }, () => {
    const depth = rand(); // 0 = far, 1 = near
    const fall = between(14, 26) - depth * 6; // near flakes a little faster
    return {
      left: between(0, 100),
      size: 2 + depth * 3.5, // 2px to 5.5px
      opacity: 0.35 + depth * 0.45, // 0.35 to 0.8
      fall,
      delay: -between(0, fall),
      drift: between(12, 36),
      sway: between(4, 8),
      blur: depth < 0.3,
    };
  });
}

export function readSnowPref(): SnowPref | null {
  try {
    return parseSnowPref(localStorage.getItem(SNOW_KEY));
  } catch {
    return null;
  }
}

export function saveSnowPref(pref: SnowPref): void {
  try {
    localStorage.setItem(SNOW_KEY, pref);
  } catch {
    /* private mode / blocked storage: the choice just won't persist */
  }
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Build the snow layer: a fixed, click-through, screen-reader-hidden container of flakes. */
export function buildSnowLayer(flakes: Flake[], doc: Document = document): HTMLElement {
  const layer = doc.createElement('div');
  layer.className = 'snow';
  layer.setAttribute('aria-hidden', 'true');
  for (const f of flakes) {
    const flake = doc.createElement('span');
    flake.className = f.blur ? 'snow__flake snow__flake--far' : 'snow__flake';
    flake.style.cssText =
      `left:${round(f.left)}%;--size:${round(f.size)}px;--o:${round(f.opacity)};` +
      `--fall:${round(f.fall)}s;--delay:${round(f.delay)}s;--drift:${round(f.drift)}px;--sway:${round(f.sway)}s`;
    layer.append(flake);
  }
  return layer;
}
