import type { MouseEvent } from 'react';
import type { Step } from '../../engine/types.ts';
import { stepLabel } from './stepLabel.ts';

interface StepProgressProps {
  steps: readonly Step[];
  current: number;
  /** Href for each step, so the dots also work as plain links (no JS). */
  hrefFor: (index: number) => string;
  onSelect: (index: number) => void;
}

/**
 * Compact progress at the top of the step card: "Step 3 of 10" + one segment per step.
 * Segments are links (jump to any step); names live in the accessible label and tooltip.
 */
export function StepProgress({ steps, current, hrefFor, onSelect }: Readonly<StepProgressProps>) {
  return (
    <nav className="progress" aria-label="Lesson steps">
      <p className="progress__count label label--ink">
        Step {current + 1} <span>of {steps.length}</span>
      </p>
      <ol className="progress__track">
        {steps.map((s, i) => (
          <li key={s.id}>
            <a
              className="progress__seg"
              data-state={i < current ? 'done' : i === current ? 'current' : 'todo'}
              href={hrefFor(i)}
              aria-current={i === current ? 'step' : undefined}
              aria-label={`Step ${i + 1}: ${s.title}`}
              title={`${i + 1}. ${stepLabel(s.id)}`}
              onClick={(e: MouseEvent) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                onSelect(i);
              }}
            />
          </li>
        ))}
      </ol>
    </nav>
  );
}
