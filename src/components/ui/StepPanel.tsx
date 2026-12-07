import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { Callout, Step } from '../../engine/types.ts';
import { Icon, type IconName } from './Icon.tsx';
import { RichText } from './RichText.tsx';

interface StepPanelProps {
  step: Step;
  /** Progress dots, rendered above the title. */
  progress: ReactNode;
  /** Short name of the next step (shown on the Next button). */
  nextLabel?: string;
  prevHref?: string;
  /** Next step, or undefined on the last step. */
  nextHref?: string;
  /** End screen (used by "Finish" on the last step). */
  doneHref: string;
  onPrev: () => void;
  onNext: () => void;
  /** First visit: show a one-time tip next to the Next button. */
  showHint?: boolean;
  /** Optional quiet line at the very bottom (e.g. report links). */
  footer?: ReactNode;
}

const CALLOUT: Record<Callout['type'], { label: string; icon: IconName }> = {
  'key-idea': { label: 'Key idea', icon: 'spark' },
  'watch-out': { label: 'Watch out', icon: 'alert' },
  'try-it': { label: 'Try it', icon: 'pointer' },
};

/**
 * The step card: progress, title (the page's h1), text, callout, then Back / Next pinned at the
 * bottom of the card — the same spot on every step, so repeated clicks never chase a moving
 * button. Long text scrolls inside the card. The text region is a polite live region so
 * screen readers hear each new step.
 * Back/Next are real links (work without JS); plain clicks are handled in place.
 */
export function StepPanel({
  step,
  progress,
  nextLabel,
  prevHref,
  nextHref,
  doneHref,
  onPrev,
  onNext,
  showHint = false,
  footer,
}: Readonly<StepPanelProps>) {
  const callout = step.callout ? CALLOUT[step.callout.type] : null;

  // The text area scrolls on its own when a step is long (Back/Next stay pinned below it).
  // New step → start at the top. While it overflows, make it keyboard-scrollable and named.
  const live = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = live.current;
    if (!el) return;
    el.scrollTop = 0;
    // data-more="true" while there is unread text below → CSS fades the bottom edge.
    const update = () => {
      const over = el.scrollHeight > el.clientHeight + 1;
      setOverflows(over);
      el.dataset.more = String(over && el.scrollTop + el.clientHeight < el.scrollHeight - 2);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro?.disconnect();
    };
  }, [step.id]);

  return (
    <div className="step">
      {progress}

      <div
        ref={live}
        className="step__live"
        aria-live="polite"
        aria-atomic="true"
        tabIndex={overflows ? 0 : undefined}
        role={overflows ? 'region' : undefined}
        aria-label={overflows ? 'Step text (scrollable)' : undefined}
      >
        <div key={step.id} className="step__body">
          {step.badge && (
            <span className="chip step__badge" data-badge={step.badge}>
              {step.badge}
            </span>
          )}
          <h1 className="step__title">{step.title}</h1>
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
        {showHint && (
          <p className="step__hint" role="note">
            New here? Press <strong>Next</strong> or <kbd>→</kbd> to move through the lesson.
          </p>
        )}
        <div className="step__buttons">
          {prevHref ? (
            <a className="btn step__back" href={prevHref} onClick={intercept(onPrev)} aria-keyshortcuts="ArrowLeft">
              <Icon name="left" /> Back
            </a>
          ) : (
            <span className="btn step__back" aria-disabled="true">
              <Icon name="left" /> Back
            </span>
          )}
          {nextHref ? (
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
            <a className="btn btn--primary step__next" href={doneHref}>
              <span>Finish lesson</span>
              <Icon name="check" />
            </a>
          )}
        </div>
        <p className="label step__keys">
          <kbd>←</kbd>
          <kbd>→</kbd> step · <kbd>R</kbd> replay · <kbd>Space</kbd> pause
        </p>
        {footer}
      </div>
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
