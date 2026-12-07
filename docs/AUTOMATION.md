# Automated lessons

A scheduled Claude run writes **one new lesson** and opens a **pull request** for it, four mornings
a week: **Monday, Wednesday, Friday and Sunday at 6:00 (Asia/Colombo)**. Nothing goes live until
the owner reviews and merges the pull request.

## How a run works

1. Stops straight away if 2 or more `auto-lesson` pull requests are still open, or the queue is empty.
2. Takes the first unchecked topic under **Ready** in [`LESSON_QUEUE.md`](LESSON_QUEUE.md).
3. Researches it on docs.aws.amazon.com, studies the model lessons, and writes the lesson.
4. A separate reviewer agent checks correctness, teaching, scene and style; the writer fixes what it finds.
5. Runs the gates: `npm test` (including the teaching-quality bar in `src/lessons/quality.ts`),
   `npm run check`, `npm run build`, `npm run check:site` and the source-link check.
6. Commits on a `lesson/<module>-<slug>` branch and opens a pull request labelled `auto-lesson`.
   If a gate failed, the pull request is a **draft** that says what failed.

The full instructions the run follows are in
[`.claude/skills/lesson-author/SKILL.md`](../.claude/skills/lesson-author/SKILL.md). Changing that
file changes what the next run does.

## What it may change

Only the new lesson file, `src/lessons/lessons.test.ts` (to list the lesson) and
`docs/LESSON_QUEUE.md`. It never edits the engine, the UI or settings, never pushes to `main`
and never merges.

## Reviewing a lesson pull request

1. Open the Vercel preview link on the pull request and click through every step.
2. Read the **Please check** list and spot-check those claims against the linked AWS docs.
3. Merge if it's right. Otherwise comment and fix it, or close it (the topic stays in the queue
   until a pull request that ticks it is merged).

## Steering it

- **What gets written next:** edit or reorder **Ready** in `LESSON_QUEUE.md`.
- **Topics that need new AWS services drawn:** listed under **Blocked**. Add the node kind to the
  engine by hand first, then move the topic to **Ready**.
- **Pause:** turn off the scheduled task in Claude. Turn it back on when you're ready.
