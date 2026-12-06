import type { MouseEvent } from 'react';
import type { Callout, Step } from '../../engine/types.ts';
import { Icon, type IconName } from './Icon.tsx';
import { RichText } from './RichText.tsx';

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

const CALLOUT: Record<Callout['type'], { label: string; icon: IconName }> = {
  'key-idea': { label: 'Key idea', icon: 'spark' },
  'watch-out': { label: 'Watch out', icon: 'alert' },
  'try-it': { label: 'Try it', icon: 'pointer' },
};

/**
 * Step title, text and callout, plus Back / Next.
 * The text region is a polite live region so screen readers hear each new step;
 * it is keyed by step so it fades in fresh (no animation with reduced motion).
 * Back/Next are real links (work without JS); plain clicks are handled in place.
 */
export function StepPanel({ step, index, count, nextLabel, prevHref, nextHref, onPrev, onNext }: Readonly<StepPanelProps>) {
  const last = index === count - 1;
  const callout = step.callout ? CALLOUT[step.callout.type] : null;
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
        <div key={step.id} className="step__body">
          <h2 className="step__title">{step.title}</h2>
          <p className="step__text">
            <RichText text={step.text} />
          </p>
          {step.callout && callout && (
            <div className="callout" data-type={step.callout.type}>
              <span className="callout__icon">
                <Icon name={callout.icon} />
              </span>
              <div>
                <p className="label">{callout.label}</p>
                <p>
                  <RichText text={step.callout.text} />
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="step__nav">
        {prevHref ? (
          <a className="btn" href={prevHref} onClick={intercept(onPrev)} aria-keyshortcuts="ArrowLeft">
            <Icon name="left" /> Back
          </a>
        ) : (
          <button type="button" className="btn" disabled>
            <Icon name="left" /> Back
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
            <Icon name="right" />
          </a>
        ) : (
          <button type="button" className="btn btn--primary step__next" disabled>
            <span>Lesson complete</span>
            <Icon name="check" />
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
