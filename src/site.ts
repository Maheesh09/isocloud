/**
 * Site-wide addresses and the "report a problem" links. Pure functions, no DOM.
 *
 * Feedback goes to GitHub Issues: no backend, public (people find existing reports instead of
 * filing duplicates), and a reporter can turn into a contributor. The issue forms live in
 * .github/ISSUE_TEMPLATE/; a link can pre-fill a form field through a query parameter named
 * after the field's `id`, so a report from a step already says which lesson and step it's about.
 */
import type { Lesson } from './engine/types.ts';

/** Public address of the site. Keep in step with `site` in astro.config.mjs. */
export const SITE_URL = 'https://isocloud.vercel.app';

export const REPO_URL = 'https://github.com/Maheesh09/isocloud';

/** Who builds IsoCloud (credited in the footer and the README). */
export const DEVELOPER = { name: 'Maheesh09', url: 'https://github.com/Maheesh09' } as const;

/** GitHub's template chooser: wrong AWS info, bug, lesson request. */
export const FEEDBACK_URL = `${REPO_URL}/issues/new/choose`;

/** Issue form files in .github/ISSUE_TEMPLATE/ that a link can open directly. */
export type IssueTemplate = 'wrong-info.yml' | 'bug.yml' | 'lesson-request.yml';

/** Link to a new issue from `template`, with a title and form fields (by field id) filled in. */
export function newIssueUrl(template: IssueTemplate, title: string, fields: Record<string, string> = {}): string {
  const q = new URLSearchParams({ template, title, ...fields });
  return `${REPO_URL}/issues/new?${q.toString()}`;
}

/** The kinds of problem a learner can report from a lesson step. */
export type StepReport = 'wrong-info' | 'bug';

const PREFIX: Record<StepReport, string> = { 'wrong-info': '[Wrong info]', bug: '[Bug]' };

/**
 * "Report a problem" link for one lesson step (0-based `index`), with the lesson, step and page
 * already filled in so the reporter only has to say what's wrong.
 */
export function stepReportUrl(
  lesson: Pick<Lesson, 'module' | 'slug' | 'title' | 'steps'>,
  index: number,
  kind: StepReport,
): string {
  const step = lesson.steps[index];
  const n = index + 1;
  const stepText = step ? `${n} of ${lesson.steps.length}: ${step.title}` : String(n);
  return newIssueUrl(`${kind}.yml`, `${PREFIX[kind]} ${lesson.title}, step ${n}`, {
    lesson: `${lesson.title} (${lesson.module}/${lesson.slug})`,
    step: stepText,
    page: `${SITE_URL}/${lesson.module}/${lesson.slug}/${n}`,
  });
}
