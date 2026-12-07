import '../components/ui/ui.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Controls } from '../components/ui/Controls.tsx';
import { FlowLegend } from '../components/ui/FlowLegend.tsx';
import { ReportLinks } from '../components/ui/ReportLinks.tsx';
import { StatusLine } from '../components/ui/StatusLine.tsx';
import { StepPanel } from '../components/ui/StepPanel.tsx';
import { StepProgress } from '../components/ui/StepProgress.tsx';
import { stepLabel } from '../components/ui/stepLabel.ts';
import { Scene } from './Scene.tsx';
import { clampStep, donePath, keyAction, metricsAt, nodeStatesAt, parseStep, stepPath } from './player.ts';
import type { FlowKind, Lesson } from './types.ts';

interface StepPlayerProps {
  lesson: Lesson;
  /** 0-based step from the URL. */
  initialStep: number;
}

/** Set once the learner has moved between steps; hides the first-run tip for good. */
const HINT_KEY = 'isocloud:hint-seen';

const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Lesson player. Two regions, side by side (stacked on phones, with the stage pinned):
 *   stage — the scene, with status, controls and legend as quiet overlays;
 *   panel — progress, step text, callout and Back / Next right under the text.
 * Owns the current step, pause and replay; keeps the URL in sync (/module/lesson/N via
 * pushState, back/forward via popstate) and handles the keyboard (← / → step, R replay,
 * Space pause).
 */
export function StepPlayer({ lesson, initialStep }: Readonly<StepPlayerProps>) {
  const count = lesson.steps.length;
  const [index, setIndex] = useState(() => clampStep(lesson, initialStep));
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const indexRef = useRef(index);
  indexRef.current = index;

  const step = lesson.steps[index]!;

  // One-time "how to move on" tip (contextual help, not a tutorial). Hidden in the server
  // render; shown after mount only if the learner has never changed step before.
  const [hint, setHint] = useState(false);
  const hintRef = useRef(false);
  hintRef.current = hint;
  useEffect(() => {
    try {
      if (!localStorage.getItem(HINT_KEY)) setHint(true);
    } catch {
      /* storage blocked: no tip */
    }
  }, []);
  const dismissHint = useCallback(() => {
    if (!hintRef.current) return;
    setHint(false);
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      /* ignore */
    }
  }, []);

  /** Show step i: restart flows, unpause, and (optionally) push a history entry. */
  const show = useCallback(
    (i: number, push: boolean) => {
      const next = clampStep(lesson, i);
      if (next === indexRef.current) return;
      setIndex(next);
      setPaused(false);
      setRun((r) => r + 1);
      dismissHint();
      if (push) history.pushState({ step: next }, '', stepPath(lesson, next));
    },
    [lesson, dismissHint],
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
  // keyboard-focusable) and bring this step's highlighted (or blocked / failed) nodes into view.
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
  // Focus: the highlighted (or blocked / failed) nodes plus this step's active edges, if they
  // all fit; otherwise the nodes alone (or the edges alone when nothing is highlighted).
  useEffect(() => {
    const el = canvas.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;
    const marked = [
      ...el.querySelectorAll('[data-state="highlight"], [data-state="blocked"], [data-state="failed"]'),
    ];
    const active = [...el.querySelectorAll('.iso-edge[data-active="true"]')];
    const span = (els: Element[]) => {
      let left = Infinity;
      let right = -Infinity;
      for (const t of els) {
        const r = t.getBoundingClientRect();
        left = Math.min(left, r.left);
        right = Math.max(right, r.right);
      }
      return { left, right };
    };
    const both = span([...marked, ...active]);
    if (both.left === Infinity) return;
    const fits = both.right - both.left <= el.clientWidth - 24;
    const focus = fits ? both : span(marked.length > 0 ? marked : active);
    const box = el.getBoundingClientRect();
    const centre = (focus.left + focus.right) / 2 - box.left + el.scrollLeft;
    el.scrollTo({ left: centre - el.clientWidth / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [index, scrollable]);

  // Phones: the scene is pinned and the text scrolls under it. On a new step, if the text's
  // top has scrolled under the scene, bring it back so reading starts at the beginning.
  const stageRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    const stage = stageRef.current;
    const panel = panelRef.current;
    if (!stage || !panel || getComputedStyle(stage).position !== 'sticky') return;
    const gap = panel.getBoundingClientRect().top - stage.getBoundingClientRect().bottom;
    const want = parseFloat(getComputedStyle(panel.parentElement!).rowGap) || 0;
    if (gap < want) window.scrollBy({ top: gap - want, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [index]);

  const states = useMemo(() => nodeStatesAt(lesson, index), [lesson, index]);
  const metrics = useMemo(() => metricsAt(lesson, index), [lesson, index]);
  // Legend: only the dot kinds on screen in this step (signaling, not a key to memorise).
  const legendKinds = useMemo(() => new Set<FlowKind>((step.flows ?? []).map((f) => f.kind)), [step]);
  const hrefFor = useCallback((i: number) => stepPath(lesson, i), [lesson]);

  return (
    <div className="player">
      <main id="main" ref={stageRef} className="player__stage card">
        <section className="stage" aria-label="Scene">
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
          <div className="stage__top">
            <StatusLine metrics={metrics} />
            <Controls paused={paused} onReplay={replay} onTogglePause={togglePause} />
          </div>
          <div className="stage__bottom">
            <FlowLegend kinds={legendKinds} />
            {scrollable && (
              <p className="stage__hint" aria-hidden="true">
                ← swipe →
              </p>
            )}
          </div>
        </section>
      </main>

      <aside ref={panelRef} className="player__panel card" aria-label="Step">
        <StepPanel
          step={step}
          progress={<StepProgress steps={lesson.steps} current={index} hrefFor={hrefFor} onSelect={goTo} />}
          nextLabel={lesson.steps[index + 1] && stepLabel(lesson.steps[index + 1]!.id)}
          prevHref={index > 0 ? hrefFor(index - 1) : undefined}
          nextHref={index < count - 1 ? hrefFor(index + 1) : undefined}
          doneHref={donePath(lesson)}
          onPrev={() => goTo(index - 1)}
          onNext={() => goTo(index + 1)}
          showHint={hint}
          footer={<ReportLinks lesson={lesson} index={index} />}
        />
      </aside>
    </div>
  );
}
