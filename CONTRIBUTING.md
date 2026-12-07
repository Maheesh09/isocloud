# Contributing to IsoCloud

Thanks for helping! IsoCloud teaches how AWS works inside, with short animated lessons. Anyone
can use it for free, with no login. Contributions of every size are welcome, from fixing one
wrong fact to writing a whole lesson.

Every change has to respect the three rules of the project:

1. **Open the link and learn.** No login, no paywall, no install. Fast on cheap laptops and phones.
2. **Show cause and effect.** Not static diagrams: show what happens, what breaks, and why.
3. **Accurate.** Every AWS fact must match the official AWS documentation. If you're not sure,
   say so in your pull request. Never guess behaviour, limits or defaults.

## Ways to help

- **Report a mistake.** If a lesson gets an AWS detail wrong or out of date,
  [open an issue](https://github.com/Maheesh09/isocloud/issues) with the lesson, the step number
  and a link to the AWS docs page that shows the right answer. This is the most valuable help
  there is.
- **Fix a mistake.** Same as above, as a pull request.
- **Improve a lesson.** Clearer wording, a better scene layout, a missing "break it" moment.
- **Write a new lesson.** See [Writing a lesson](#writing-a-lesson). Please open an issue first
  so we can agree on the topic and check it doesn't need new node types.
- **Improve the site or the engine.** Accessibility, performance, phone layout, bugs.

For anything bigger than a small fix, open an issue first. It saves you from writing something
that doesn't fit the plan in [`docs/PLAN.md`](docs/PLAN.md).

Security problems go through a private report instead, as described in
[SECURITY.md](SECURITY.md).

## Set up

You need Node.js 22.23.4 or newer.

```sh
git clone https://github.com/Maheesh09/isocloud.git
cd isocloud
npm install
npm run dev       # http://localhost:4321
```

Before you open a pull request, run the same checks CI runs:

```sh
npm run check          # type check
npm test               # unit tests, including the lesson content rules
npm run build          # production build
npm run check:site     # links, page tags and sitemap in the build
npm run check:sources  # every AWS docs page you cite still exists (needs internet)
```

## How the code is organised

```
src/
  engine/        generic: iso math, Scene, blocks, flows, StepPlayer, types.ts (the lesson schema)
  components/    node components (one per AWS service) and UI pieces
  lessons/       one folder per lesson: <module>/<NN-slug>/lesson.ts
  layouts/       Astro layouts
  pages/         routes
  styles/        design tokens and global CSS
docs/PLAN.md     the plan, curriculum, lesson schema and roadmap
```

Two rules hold the project together:

- **The engine is generic.** Never put lesson-specific logic in `src/engine/`. If a lesson needs
  something new, it becomes a general capability that any lesson can use.
- **Lessons are data.** A new lesson is a new folder in `src/lessons/` and nothing else.

## Writing a lesson

### 1. Create the folder

Lessons live in `src/lessons/<module>/<NN-slug>/lesson.ts`, for example
`src/lessons/serverless/04-eventbridge-rules/lesson.ts`. The module must be one of the ids in
[`src/lessons/modules.ts`](src/lessons/modules.ts). The folder name is the order number plus the
slug: the slug must match `slug` inside the file (a test checks this), and the number should
match `order`.

The easiest start is to copy an existing lesson in the same module and replace its content.
The site picks up new folders automatically.

### 2. Fill in `lesson.ts`

A lesson is a typed `Lesson` object (see [`src/engine/types.ts`](src/engine/types.ts)):

- `title`, `summary`, `minutes`, `level`, and `outcomes` (the "You'll learn" list)
- `scene`: the **nodes** (blocks and plates) and the **edges** between them
- `steps`: 8 to 10 steps, each with an `id`, `title`, `text`, an optional `badge`, and what
  changes in the scene: node states, new nodes (`show`), moving `flows`, `metrics` and a
  `callout`
- `sources`: the AWS docs pages you used to check the facts

Node types are limited to the `NodeKind` list in `types.ts`. If your topic needs one that isn't
there (for example a container service), say so in your issue. Adding a node type is a schema
change, and those are made on purpose, with [`docs/PLAN.md`](docs/PLAN.md) section 6 updated in the
same change.

Some things that trip people up:

- Screen position works like this: `x` grows with `gx - gy` and `y` grows with `gx + gy`. Look
  at your scene on a phone as well as a desktop, and keep labels from overlapping edges.
- Node states don't carry over between steps. Each step lists the states it needs. Metrics do
  carry over until a later step sets new ones.
- For a blocked flow, `stopAt` must be a node on that edge.

### 3. Follow the lesson shape

Every lesson follows the same arc, one idea per step:

**hook > problem > build up > break it > fix it > recap**

The "break it" step is what makes IsoCloud different. Break something real (a wrong rule, a
missing permission, a stopped server), show the effect, then fix it and explain why the fix
works.

`npm test` checks the shape for you with the teaching-quality bar in
[`src/lessons/quality.ts`](src/lessons/quality.ts): 8 to 10 steps, a `setup` first step and a
`recap` last step, at least one `fix` step, at most 90 words per step, 3 to 5 outcomes, at least
2 callouts and at least 3 AWS docs sources. The header comment must also say when the facts were
checked (`Verified against <AWS guide> on YYYY-MM-DD`).

### 4. Write for beginners

- Plain English and short sentences. Explain every term the first time you use it.
- **Every step must make sense as text alone**, for screen reader users and people with
  reduced motion turned on. Don't write "as you can see".
- **No em dashes (—) or en dashes (–)** in lesson text. Use a full stop, a comma or a colon.
  A unit test checks this.
- Use real AWS names in the text (Amazon S3, security group, and so on), but no AWS logos.

### 5. Check every fact

- Every AWS claim must match a page on **docs.aws.amazon.com**. Put each page in `sources`,
  with its exact page title. A test rejects sources from anywhere else.
- If the docs don't say something, the lesson doesn't say it either. Rephrase or leave it out.
- If you simplify something for the picture (for example, drawing a rule as its own block),
  say so in a comment at the top of the file and keep the text accurate.
- Run `npm run check:sources` to make sure every page you cite exists.

### 6. Register it with the tests

Add your lesson to the list in [`src/lessons/lessons.test.ts`](src/lessons/lessons.test.ts).
A test fails if you forget, so you'll know.

## Pull requests

- Keep each pull request to one thing: one lesson, one fix, one feature.
- Use a [conventional commit](https://www.conventionalcommits.org/) style title, for example
  `content(storage): add EFS lesson`, `fix: label overlaps edge on phones`,
  `feat(engine): ...`, `docs: ...` or `chore: ...`.
- For visual changes, add screenshots on desktop and on a phone-sized screen.
- For lesson changes, list the AWS docs pages you checked.
- Don't add npm dependencies without discussing it in an issue first. The site has to stay
  small and fast.
- CI must pass. A code owner reviews every pull request (see
  [`.github/CODEOWNERS`](.github/CODEOWNERS)).

## License

By contributing, you agree that your contributions are licensed under the project's licenses:
code under [MIT](LICENSE), and lesson content in `src/lessons/**` under
[CC BY 4.0](LICENSE-CONTENT).

IsoCloud is not affiliated with or endorsed by Amazon Web Services.
