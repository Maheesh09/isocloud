import { useEffect, useRef } from 'react';
import type { Step } from '../../engine/types.ts';
import { Icon } from './Icon.tsx';
import { stepLabel } from './stepLabel.ts';

interface StepTimelineProps {
  steps: readonly Step[];
  current: number;
  /** Href for each step, so the timeline also works as plain links. */
  hrefFor: (index: number) => string;
  onSelect: (index: number) => void;
}

/** Numbered steps with short names; click to jump. Done steps show a tick. */
export function StepTimeline({ steps, current, hrefFor, onSelect }: Readonly<StepTimelineProps>) {
  const list = useRef<HTMLOListElement>(null);

  // Keep the current step in view when the timeline scrolls sideways (small screens).
  // Scrolls only the list, never the page.
  useEffect(() => {
    const ol = list.current;
    const li = ol?.children[current] as HTMLElement | undefined;
    if (!ol || !li || ol.scrollWidth <= ol.clientWidth) return;
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ol.scrollTo({
      left: li.offsetLeft - ol.clientWidth / 2 + li.offsetWidth / 2,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, [current]);

  return (
    <nav aria-label="Lesson steps">
      <div className="timeline-head">
        <span className="label label--ink">In this lesson</span>
        <span className="label">
          Step {current + 1} of {steps.length}
        </span>
      </div>
      <ol className="timeline" ref={list}>
        {steps.map((s, i) => {
          const done = i < current;
          return (
            <li
              key={s.id}
              className={`tl-step${i === current ? ' is-current' : ''}${done ? ' is-done' : ''}`}
            >
              <a
                className="tl-step__btn"
                href={hrefFor(i)}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`Step ${i + 1}: ${s.title}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  onSelect(i);
                }}
              >
                <span className="tl-step__num" aria-hidden="true">
                  {done ? <Icon name="check" size={14} /> : i + 1}
                </span>
                <span className="tl-step__name" aria-hidden="true" title={s.title}>
                  {stepLabel(s.id)}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
