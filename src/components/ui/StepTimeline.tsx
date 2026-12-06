import type { Step } from '../../engine/types.ts';
import { stepLabel } from './stepLabel.ts';

interface StepTimelineProps {
  steps: readonly Step[];
  current: number;
  /** Href for each step, so the timeline also works as plain links. */
  hrefFor: (index: number) => string;
  onSelect: (index: number) => void;
}

/** Numbered steps with short names; click to jump. */
export function StepTimeline({ steps, current, hrefFor, onSelect }: Readonly<StepTimelineProps>) {
  return (
    <nav aria-label="Lesson steps">
      <div className="timeline-head">
        <span className="label label--ink">In this lesson</span>
        <span className="label">
          Step {current + 1} of {steps.length}
        </span>
      </div>
      <ol className="timeline">
        {steps.map((s, i) => (
          <li
            key={s.id}
            className={`tl-step${i === current ? ' is-current' : ''}${i < current ? ' is-done' : ''}`}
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
                {i + 1}
              </span>
              <span className="tl-step__name" aria-hidden="true" title={s.title}>
                {stepLabel(s.id)}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
