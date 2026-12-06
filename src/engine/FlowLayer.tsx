import { useEffect, useRef, useState } from 'react';
import { animate, type AnimationPlaybackControls } from 'motion';
import { REPEAT_GAP, flowFrame, restT, type Frame } from './flow.ts';
import { pointAt } from './paths.ts';
import type { Point } from './iso.ts';
import type { FlowKind } from './types.ts';

export interface DotSpec {
  key: string;
  kind: FlowKind;
  points: Point[];
  length: number;
  stopDist: number;
  /** Seconds before the first cycle. */
  delay: number;
  /** Seconds per cycle. */
  cycle: number;
}

const DOT_R = 5;

interface FlowLayerProps {
  dots: DotSpec[];
  paused?: boolean;
}

/**
 * Animated flow dots. Each dot loops one 0→1 cycle; flowFrame() maps progress to
 * position/opacity/scale, written straight to the DOM (no React re-render per frame).
 * Server render and reduced motion show each dot's settled end state.
 */
export function FlowLayer({ dots, paused = false }: Readonly<FlowLayerProps>) {
  const reduced = usePrefersReducedMotion();
  return (
    <g className="iso-flows">
      {dots.map((d) => (
        <FlowDot key={d.key} spec={d} paused={paused} animated={!reduced} />
      ))}
    </g>
  );
}

function FlowDot({ spec, paused, animated }: Readonly<{ spec: DotSpec; paused: boolean; animated: boolean }>) {
  const ref = useRef<SVGGElement>(null);
  const controls = useRef<AnimationPlaybackControls | null>(null);
  const specRef = useRef(spec);
  specRef.current = spec;

  const rest = frameAt(spec, restT(spec.kind));
  const restPos = pointAt(spec.points, rest.dist);

  useEffect(() => {
    const el = ref.current;
    if (!el || !animated) return;
    const s = specRef.current;
    const apply = (t: number) => applyFrame(el, s, frameAt(s, t));
    apply(0);
    const c = animate(0, 1, {
      duration: s.cycle,
      delay: s.delay,
      repeat: Infinity,
      repeatDelay: REPEAT_GAP,
      ease: 'linear',
      onUpdate: apply,
    });
    controls.current = c;
    return () => {
      c.stop();
      controls.current = null;
      applyFrame(el, s, frameAt(s, restT(s.kind)));
    };
  }, [spec.key, animated]);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (paused) c.pause();
    else c.play();
  }, [paused, animated]);

  return (
    <g
      ref={ref}
      className="iso-dot"
      data-kind={spec.kind}
      data-hit={rest.hit ? 'true' : 'false'}
      transform={`translate(${round(restPos.x)} ${round(restPos.y)})`}
      opacity={round(rest.opacity)}
    >
      <circle className="iso-dot__ring" r={DOT_R + 4} />
      <circle className="iso-dot__core" r={round(DOT_R * rest.scale)} />
    </g>
  );
}

function frameAt(s: DotSpec, t: number): Frame {
  return flowFrame(s.kind, t, s.length, s.stopDist);
}

function applyFrame(el: SVGGElement, s: DotSpec, f: Frame) {
  const p = pointAt(s.points, f.dist);
  el.setAttribute('transform', `translate(${round(p.x)} ${round(p.y)})`);
  el.setAttribute('opacity', String(round(f.opacity)));
  el.dataset.hit = f.hit ? 'true' : 'false';
  el.lastElementChild?.setAttribute('r', String(round(DOT_R * f.scale)));
}

function round(n: number): number {
  return Math.round(n * 100) / 100 + 0;
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

/** Only affects effects (never markup), so reading it on first client render is hydration-safe. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => globalThis.matchMedia?.(REDUCED_QUERY).matches ?? true);
  useEffect(() => {
    const mq = globalThis.matchMedia?.(REDUCED_QUERY);
    if (!mq) return;
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}
