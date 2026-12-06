import '../components/ui/ui.css';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Controls } from '../components/ui/Controls.tsx';
import { FlowLegend } from '../components/ui/FlowLegend.tsx';
import { MetricCards } from '../components/ui/MetricCards.tsx';
import { StepPanel } from '../components/ui/StepPanel.tsx';
import { StepTimeline } from '../components/ui/StepTimeline.tsx';
import { stepLabel } from '../components/ui/stepLabel.ts';
import { Scene } from './Scene.tsx';
import { clampStep, keyAction, metricsAt, nodeStatesAt, parseStep, stepPath } from './player.ts';
import type { FlowKind, Lesson } from './types.ts';

interface StepPlayerProps {
  lesson: Lesson;
  /** 0-based step from the URL. */
  initialStep: number;
  /** Lesson header (static HTML from Astro), shown above the stage. */
  children?: ReactNode;
  /** Extra card under the step panel (e.g. "You'll learn"), static HTML from Astro. */
  extra?: ReactNode;
}

/**
 * Lesson player: owns the current step, pause and replay; keeps the URL in sync
 * (/module/lesson/N via pushState, back/forward via popstate) and handles the keyboard
 * (← / → step, R replay, Space pause). Renders the lesson card and the step panel.
 */
export function StepPlayer({ lesson, initialStep, children, extra }: Readonly<StepPlayerProps>) {
  const count = lesson.steps.length;
  const [index, setIndex] = useState(() => clampStep(lesson, initialStep));
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const indexRef = useRef(index);
  indexRef.current = index;

  const step = lesson.steps[index]!;

  /** Show step i: restart flows, unpause, and (optionally) push a history entry. */
  const show = useCallback(
    (i: number, push: boolean) => {
      const next = clampStep(lesson, i);
      if (next === indexRef.current) return;
      setIndex(next);
      setPaused(false);
      setRun((r) => r + 1);
      if (push) history.pushState({ step: next }, '', stepPath(lesson, next));
    },
    [lesson],
  );
  const goTo = useCallback((i: number) => show(i, true), [show]);
  const replay = useCallback(() => {
    setPaused(false);
    setRun((r) => r + 1);
  }, []);
  const togglePause = useCallback(() => setPaused((p) => !p), []);

  // Page title follows the step.
  useEffect(() => {
    document.title = `${step.title} · ${lesson.title} · IsoCloud`;
  }, [step.title, lesson.title]);

  // Browser back / forward.
  useEffect(() => {
    const onPop = () => {
      const seg = location.pathname.split('/').findLast(Boolean);
      const i = parseStep(seg, count);
      if (i !== null) show(i, false);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [count, show]);

  // Keyboard: ← / → step, R replay, Space pause.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const t = e.target instanceof Element ? e.target : null;
      const action = keyAction(e.key, {
        inText: !!t?.closest('input, textarea, select, [contenteditable="true"]'),
        onControl: !!t?.closest('button, a, summary, [role="button"]'),
        modifier: e.ctrlKey || e.altKey || e.metaKey,
      });
      if (!action) return;
      e.preventDefault();
      if (action === 'next') goTo(indexRef.current + 1);
      else if (action === 'prev') goTo(indexRef.current - 1);
      else if (action === 'replay') replay();
      else togglePause();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [goTo, replay, togglePause]);

  // Small screens: the stage pans sideways. Track whether it can scroll (then it must be
  // keyboard-focusable) and bring this step's highlighted node into view.
  const canvas = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const el = canvas.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => setScrollable(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const el = canvas.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;
    const targets = el.querySelectorAll('[data-state="highlight"]');
    if (targets.length === 0) return;
    const box = el.getBoundingClientRect();
    let left = Infinity;
    let right = -Infinity;
    targets.forEach((t) => {
      const r = t.getBoundingClientRect();
      left = Math.min(left, r.left);
      right = Math.max(right, r.right);
    });
    const centre = (left + right) / 2 - box.left + el.scrollLeft;
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: centre - el.clientWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
  }, [index, scrollable]);

  const states = useMemo(() => nodeStatesAt(lesson, index), [lesson, index]);
  const metrics = useMemo(() => metricsAt(lesson, index), [lesson, index]);
  const legendKinds = useMemo(
    () => new Set<FlowKind>(lesson.steps.flatMap((s) => (s.flows ?? []).map((f) => f.kind))),
    [lesson],
  );
  const hrefFor = useCallback((i: number) => stepPath(lesson, i), [lesson]);

  return (
    <>
      <main id="main" className="lesson-main card">
        {children}
        <section className="stage" aria-label="Scene">
          <div className="stage__bar">
            <div className="stage__metrics">
              <MetricCards metrics={metrics} />
            </div>
            <Controls paused={paused} onReplay={replay} onTogglePause={togglePause} />
          </div>
          <div
            ref={canvas}
            className="stage__canvas"
            tabIndex={scrollable ? 0 : undefined}
            role={scrollable ? 'region' : undefined}
            aria-label={scrollable ? 'Scene. Scroll sideways to see all of it.' : undefined}
          >
            <span className="stage__corner stage__corner--tl" aria-hidden="true" />
            <span className="stage__corner stage__corner--tr" aria-hidden="true" />
            <span className="stage__corner stage__corner--bl" aria-hidden="true" />
            <span className="stage__corner stage__corner--br" aria-hidden="true" />
            <Scene
              nodes={lesson.scene.nodes}
              edges={lesson.scene.edges}
              flows={step.flows}
              states={states}
              paused={paused}
              runKey={`${index}-${run}`}
              label={`Diagram for step ${index + 1}: ${step.title}. The step text describes what it shows.`}
            />
          </div>
          <p className="stage__hint" aria-hidden="true">
            ← swipe to see the whole picture →
          </p>
          <div className="stage__legend">
            <FlowLegend kinds={legendKinds} />
          </div>
        </section>
        <div className="lesson-timeline">
          <StepTimeline steps={lesson.steps} current={index} hrefFor={hrefFor} onSelect={goTo} />
        </div>
      </main>

      <aside className="step-panel" aria-label="Step">
        <div className="card step-panel__card">
          <StepPanel
            step={step}
            index={index}
            count={count}
            nextLabel={lesson.steps[index + 1] && stepLabel(lesson.steps[index + 1]!.id)}
            prevHref={index > 0 ? hrefFor(index - 1) : undefined}
            nextHref={index < count - 1 ? hrefFor(index + 1) : undefined}
            onPrev={() => goTo(index - 1)}
            onNext={() => goTo(index + 1)}
          />
        </div>
        {extra && <div className="card step-panel__extra">{extra}</div>}
      </aside>
    </>
  );
}
