---
name: lesson-author
description: Write one new IsoCloud lesson to the same standard as the existing ones and open a pull request for it. Use for the scheduled lesson run, or whenever someone asks for a new lesson.
---

# lesson-author

You are adding **one** lesson to IsoCloud, a free site that shows how AWS works inside with
animated isometric scenes. The person who owns this repo reviews every lesson before it goes live.
Your job is to hand them a lesson that is correct, clear and as good as the best ones already here.
Accuracy matters more than finishing: a wrong lesson is worse than no lesson.

Read `docs/PLAN.md` (sections 2, 4, 5 and 6) once before starting.

## Hard limits

- **Change only these files**, nothing else:
  - `src/lessons/<module>/<NN>-<slug>/lesson.ts` (the new lesson; `NN` = its `order`, two digits)
  - `src/lessons/lessons.test.ts` (import the lesson and add it to the `lessons` list)
  - `docs/LESSON_QUEUE.md` (tick the topic's box)
- Never edit the engine, components, styles, pages, configs, workflows, other lessons or
  `src/lessons/quality.ts`. If the lesson can't be done without that (a missing node kind, a
  missing engine feature), **stop**: open a **draft** pull request that explains what is missing
  and change nothing else. Don't lower a quality limit to make a lesson pass.
- Never push to `main`, never merge, never force-push, never close or edit someone else's PR.
- Use only AWS facts you read on a docs.aws.amazon.com page **during this run**. No numbers,
  limits, defaults or behaviour from memory. If the docs don't clearly say it, leave it out.

## The run, step by step

### 1. Safety checks (stop early if any fails)
1. `git checkout main && git pull`.
2. Count open pull requests with the `auto-lesson` label. Use GitHub's **REST API** (`gh api`);
   GraphQL commands such as `gh pr list` and `gh pr create` are not available in scheduled runs:
   `gh api "repos/Maheesh09/isocloud/issues?state=open&labels=auto-lesson&per_page=100" --jq '[.[] | select(.pull_request)] | length'`.
   **If there are 2 or more, stop**: the owner hasn't reviewed the last ones yet. Write nothing.
3. Check `docs/LESSON_QUEUE.md` has at least one unchecked item under **Ready**. If not, stop and
   say the queue is empty.

### 2. Pick the topic
Take the **first unchecked** item under **Ready**. Skip it (and take the next) if:
- a lesson with that `module/slug` already exists in `src/lessons/`, or
- an open pull request already uses the branch `lesson/<module>-<slug>`
  (`gh api "repos/Maheesh09/isocloud/pulls?state=open&head=Maheesh09:lesson/<module>-<slug>" --jq length`).

Set `order` to one more than the highest `order` in that module (1 for an empty module).

### 3. Research
- Find the official pages for every claim the topic's "Covers" list needs, on
  `docs.aws.amazon.com`. Read them with your web fetch tool.
- Keep notes: each fact, and the exact URL it came from. Prefer user guides over blog posts;
  only `https://docs.aws.amazon.com/...` URLs may go in `sources`.
- If the docs contradict the queue item's wording, the docs win; follow them and note it in the PR.

### 4. Learn the house standard
Read, in full:
- `src/lessons/serverless/02-sqs-queues/lesson.ts` (a model lesson),
- `src/lessons/networking/03-security-groups-vs-nacls/lesson.ts` (a model break-and-fix lesson),
- the existing lessons in the same module, so you don't repeat them and you build on them,
- `src/engine/types.ts` (the schema) and `src/engine/validate.ts`.

### 5. Plan the lesson (before writing code)
- **Story** of 9 or 10 steps: `setup` → (`problem`) → `build` steps → `break` → `fix` → … → `recap`.
  Something must go wrong and be put right, so the learner sees *why* each piece exists.
- **Scene**: a few nodes in a readable layout. Use plates (`region`, `az`, `vpc`, `subnet`) for
  containers. Keep the main path on one row (one `gy` value) like the model lessons, and put side
  nodes in front of or behind it. Only use node kinds from `NodeKind` in `src/engine/types.ts`.
- Decide which nodes are hidden at first and when each appears (`show`), which flows run in each
  step, where a flow stops (`stopAt`), and which node turns `failed` or `blocked`.

### 6. Write `lesson.ts`
Copy the structure of the model lessons exactly.
- **Header comment** with: what the lesson covers; `Verified against <AWS guide names> on <today, YYYY-MM-DD>`;
  "Each AWS statement below matches the page noted next to it in `sources`"; any **teaching
  simplifications** (where the picture simplifies reality, and how the text states it correctly);
  a short note on the scene layout.
- **Voice**: plain English, short sentences, beginners first, friendly. One idea per step.
  Use `**bold**` for key terms the first time, `` `code` `` for values (ports, CIDRs, names).
  Use curly quotes and apostrophes (’ “ ”) like the other lessons. **No em dashes or en dashes.**
- **Every step's text must make sense without the animation** (screen readers, reduced motion).
- **Callouts**: `key-idea` for the main point, `watch-out` for a common mistake, `try-it` for a
  small thing to try. At least 2 in the lesson.
- **Metrics**: 1 or 2 per step that change as the story moves (e.g. "Site up: Yes/No").
- `sources`: every docs page you used, with its real page title.
- Then add the lesson to `src/lessons/lessons.test.ts` (import + `lessons` list).

### 7. Independent review
Start a **separate agent** that has not seen your work. Give it the lesson file, your research
notes with URLs, and this rubric. Ask it to report problems only, ranked by severity:

1. **Correctness**: every AWS statement is supported by a cited page; nothing outdated; no
   invented numbers or defaults; simplifications are stated honestly.
2. **Teaching**: a beginner can follow every step; nothing used before it's explained; the
   break and fix are realistic; the recap matches what was taught.
3. **Scene**: the picture matches the text in every step; nodes appear when first mentioned;
   flows stop at the node the text says blocks them.
4. **House style**: voice, length, no dashes, curly quotes, bold and code used as in other lessons.

Fix everything it finds. Run the review again if you changed a lot (at most 2 rounds). Keep its
final notes for the pull request. If a correctness problem can't be resolved from the docs,
remove that claim.

### 8. Gates (all must pass)
Run, in order:
1. `npm ci` (if `node_modules` is missing)
2. `npm test` (includes `validateLesson` and the teaching-quality bar in `src/lessons/quality.ts`)
3. `npm run check`
4. `npm run build` then `npm run check:site`
5. `npm run check:sources`. If it fails only because the network can't reach AWS docs from the
   shell, open each new source URL with your web fetch tool instead and confirm it loads the
   right page (not a redirect to a guide's front page).
6. If a browser is available (Playwright or Chrome): run `npm run preview`, open every step of the
   new lesson at 1440×900 and at 390×844, and check that labels don't overlap or run off the
   scene. Fix the layout if they do.

If a gate still fails after you've tried to fix it, don't hide it: continue to step 9 and open
the pull request as a **draft**, with the failure explained at the top.

### 9. Commit, push, open the pull request
- Tick the topic's box in `docs/LESSON_QUEUE.md`.
- Branch: `lesson/<module>-<slug>`. Commit author: `Maheesh09 <pramudithamaheesha@gmail.com>`.
- Commit message: `content(<module>): add <short lesson title> lesson`. **No `Co-Authored-By`
  or other attribution lines** in commits, and no "Generated with" footer in the pull request:
  the owner wants commits and PRs to show only Maheesh09.
- Push the branch (`git -c push.negotiate=true push -u origin lesson/<module>-<slug>`), then open
  the pull request with the **REST API** (not `gh pr create`):
  `gh api repos/Maheesh09/isocloud/pulls -f title='New lesson: <lesson title>' -f head='lesson/<module>-<slug>' -f base='main' -F body=@<body file>`
  (`-F body=@file` reads the file; `-f` would send the literal text. Add `-F draft=true` for a
  draft.) Then add the label:
  `gh api repos/Maheesh09/isocloud/issues/<number>/labels -f "labels[]=auto-lesson"`.
  If the label doesn't exist yet, create it first with
  `gh api repos/Maheesh09/isocloud/labels -f name=auto-lesson -f color=5319e7`.
- Pull request body:
  - one paragraph: what the lesson teaches and its story (setup, what breaks, the fix)
  - **Preview**: the Vercel preview link appears on the PR once it builds; tell the reviewer
    to click through `/<module>/<slug>/1`
  - **AWS sources**: the list, with what each one backs up
  - **Teaching simplifications**: copied from the header comment
  - **Independent review**: the reviewer's findings and what you changed
  - **Gates**: each gate and its result
  - **Please check**: the 2 or 3 claims a human should double-check most
  - how many topics are left in **Ready**; if 3 or fewer, say "the queue needs refilling"

### 10. Finish
Report in one short message: the topic, the PR link, and whether it's ready or a draft (and why).
If you stopped early (step 1 or a hard limit), say why in one line.
