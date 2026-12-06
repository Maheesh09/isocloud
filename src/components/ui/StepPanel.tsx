import type { MouseEvent } from 'react';
import type { Callout, Step } from '../../engine/types.ts';

interface StepPanelProps {
  step: Step;
  index: number;
  count: number;
  /** Short name of the next step (shown on the Next button). */
  nextLabel?: string;
  prevHref?: string;
  nextHref?: string;
  onPrev: () => void;
  onNext: () => void;
}

const CALLOUT: Record<Callout['type'], { label: string; icon: string }> = {
  'key-idea': { label: 'Key idea', icon: '✦' },
  'watch-out': { label: 'Watch out', icon: '!' },
  'try-it': { label: 'Try it', icon: '→' },
};

/**
 * Step title, text and callout, plus Back / Next.
 * The text region is a polite live region so screen readers hear each new step.
 * Back/Next are real links (work without JS); clicks are handled in place.
 */
export function StepPanel({ step, index, count, nextLabel, prevHref, nextHref, onPrev, onNext }: Readonly<StepPanelProps>) {
  const last = index === count - 1;
  return (
    <div className="step">
      <div className="step__head">
        <span className="label label--ink">
          Step {index + 1} / {count}
        </span>
        {step.badge && (
          <span className="chip step__badge" data-badge={step.badge}>
            {step.badge}
          </span>
        )}
      </div>

      <div aria-live="polite" aria-atomic="true">
        <h2 className="step__title">{step.title}</h2>
        <p className="step__text">{step.text}</p>
        {step.callout && (
          <div className="callout" data-type={step.callout.type}>
            <span className="callout__icon" aria-hidden="true">
              {CALLOUT[step.callout.type].icon}
            </span>
            <div>
              <p className="label">{CALLOUT[step.callout.type].label}</p>
              <p>{step.callout.text}</p>
            </div>
          </div>
        )}
      </div>

      <div className="step__nav">
        {prevHref ? (
          <a className="btn" href={prevHref} onClick={intercept(onPrev)} aria-keyshortcuts="ArrowLeft">
            ← Back
          </a>
        ) : (
          <button type="button" className="btn" disabled>
            ← Back
          </button>
        )}
        {!last && nextHref ? (
          <a
            className="btn btn--primary step__next"
            href={nextHref}
            onClick={intercept(onNext)}
            aria-keyshortcuts="ArrowRight"
          >
            <span>Next{nextLabel ? `: ${nextLabel}` : ''}</span>
            <span aria-hidden="true">→</span>
          </a>
        ) : (
          <button type="button" className="btn btn--primary step__next" disabled>
            <span>Lesson complete</span>
            <span aria-hidden="true">✓</span>
          </button>
        )}
      </div>
      <p className="step__keys label">
        <kbd>←</kbd>
        <kbd>→</kbd> step · <kbd>R</kbd> replay · <kbd>Space</kbd> pause
      </p>
    </div>
  );
}

/** Handle plain left-clicks in place; let modified clicks open links normally. */
function intercept(fn: () => void) {
  return (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    fn();
  };
}
