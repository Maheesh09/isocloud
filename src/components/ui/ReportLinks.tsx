import type { Lesson } from '../../engine/types.ts';
import { stepReportUrl } from '../../site.ts';

interface ReportLinksProps {
  lesson: Lesson;
  /** 0-based current step. */
  index: number;
}

/**
 * Quiet "Problem with this step?" line under Back / Next. Each link opens a GitHub issue form in
 * a new tab with the lesson, step and page already filled in, so the learner only says what's
 * wrong. A new tab, so the lesson stays where it was.
 */
export function ReportLinks({ lesson, index }: Readonly<ReportLinksProps>) {
  return (
    <p className="step__report">
      Problem with this step?{' '}
      <a href={stepReportUrl(lesson, index, 'wrong-info')} target="_blank" rel="noopener noreferrer">
        Wrong AWS info<span className="visually-hidden"> (opens a GitHub issue in a new tab)</span>
      </a>
      <span aria-hidden="true"> · </span>
      <a href={stepReportUrl(lesson, index, 'bug')} target="_blank" rel="noopener noreferrer">
        Something broken<span className="visually-hidden"> (opens a GitHub issue in a new tab)</span>
      </a>
    </p>
  );
}
