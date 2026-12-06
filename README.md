# IsoCloud

**See how the cloud works inside.** Free, no-login, open-source lessons that show what happens
*inside* AWS with animated isometric scenes: requests move, get blocked, and get through.

- Open a link and learn — no account, no paywall, no install.
- Cause and effect — every lesson breaks something and fixes it.
- Accurate — every AWS fact is checked against the official AWS documentation, and each lesson
  lists its sources.

First lesson: **How a request reaches EC2** (VPC, subnets, internet gateway, route tables,
public IPs, security groups, network ACLs).

> Not affiliated with or endorsed by Amazon Web Services.

## Run it locally

Requires Node.js 22.23.4 or newer (`.node-version` pins 24 for hosting).

```sh
npm install
npm run dev       # http://localhost:4321
npm test          # unit tests (Node's built-in runner, no extra dependencies)
npm run build     # static site in ./dist
npm run preview   # serve the build
```

## Deploy

The site is fully static (`dist/`). Either host works with no extra setup:

- **Vercel** — import the GitHub repo. `vercel.json` sets the build, output and headers.
- **Cloudflare Pages** — connect the repo; build command `npm run build`, output directory `dist`.
  `public/_headers` sets the headers; `.node-version` picks Node 24.

GitHub Actions (`.github/workflows/ci.yml`) runs the tests and the build on every push and pull
request.

## How it's built

Astro (static) + React islands + TypeScript, SVG only (our own isometric projection),
`motion` for flow animations. Lessons are data: a lesson is a folder in `src/lessons/` with a
typed `lesson.ts`. See [`docs/PLAN.md`](docs/PLAN.md) for the plan, the lesson schema and the
roadmap.

## License

Code: [MIT](LICENSE). Lesson content (`src/lessons/**`): [CC BY 4.0](LICENSE-CONTENT).
