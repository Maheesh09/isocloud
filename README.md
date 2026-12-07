# IsoCloud

**See how the cloud works inside.** Free, no-login, open-source lessons that show what happens
*inside* AWS with animated isometric scenes: requests move, get blocked, and get through.

**Try it: [isocloud.vercel.app](https://isocloud.vercel.app)**

[![IsoCloud: an isometric scene of a request travelling from a user, through an internet gateway, a network ACL and a security group, to a web server](public/og.png)](https://isocloud.vercel.app)

- **Open a link and learn.** No account, no paywall, no install. Works on phones.
- **Cause and effect.** Every lesson breaks something on purpose, then fixes it, so you see why
  each piece is there.
- **Accurate.** Every AWS fact is checked against the official AWS documentation, and each lesson
  lists its sources.

> Not affiliated with or endorsed by Amazon Web Services.

## Lessons

26 lessons so far, each 8 to 10 short steps (about ten minutes).

| Module | Lessons |
| --- | --- |
| 00 · Cloud basics | Regions and Availability Zones · Who secures what? · How you pay for AWS |
| 01 · IAM | Users, groups and roles · How AWS decides: allow or deny · Roles for AWS services |
| 02 · Networking | How a request reaches EC2 · Private subnets and NAT gateways · Security groups vs network ACLs · How DNS finds your server · VPC peering and endpoints |
| 03 · Compute | The life of an EC2 instance · Load balancers · Auto Scaling |
| 04 · Storage | S3: buckets, objects and versions · EBS volumes and snapshots · S3 storage classes and lifecycle |
| 05 · Databases | RDS and Multi-AZ · Read replicas · DynamoDB: keys decide everything |
| 07 · Serverless & events | Lambda: code without servers · SQS: put a queue in between · SNS: one message, many listeners · EventBridge: send each event where it belongs |
| 10 · Observability | CloudWatch: metrics and alarms · CloudWatch Logs: from records to alerts |

Coming later: Containers, CI/CD, Infrastructure as Code and Whole systems. See
[`docs/PLAN.md`](docs/PLAN.md) for the full roadmap.

## Contributing

Fixes, new lessons and bug reports are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for how
to set up, how to write a lesson, and how facts are checked. To report a security problem,
see [SECURITY.md](SECURITY.md).

## Found a mistake?

Accuracy matters more than anything else here. If a lesson gets an AWS detail wrong, use the
**"Problem with this step?"** link under the Back and Next buttons. It opens a GitHub issue with
the lesson, step and page already filled in; just add what's wrong and a link to the AWS docs
page that shows the right answer. The **Feedback** link in the footer opens the same forms, plus
one for lesson requests.

## Run it locally

Requires Node.js 22.23.4 or newer (`.node-version` pins 24 for hosting).

```sh
npm install
npm run dev       # http://localhost:4321
npm test          # unit tests (Node's built-in runner, no extra dependencies)
npm run check     # type check (astro check)
npm run build     # static site in ./dist
npm run preview   # serve the build

npm run check:site     # after a build: links, page tags and sitemap in ./dist
npm run check:sources  # every AWS docs page the lessons cite still exists (needs internet)
```

<<<<<<< HEAD
## Deploy

The site is fully static (`dist/`). Either host works with no extra setup:

- **Vercel:** import the GitHub repo. `vercel.json` sets the build, output and headers.
- **Cloudflare Pages:** connect the repo, with build command `npm run build` and output directory
  `dist`. `public/_headers` sets the headers and `.node-version` picks Node 24.

If you deploy to a different address, change `site` in `astro.config.mjs` (it feeds the canonical
links, the link preview image and `/sitemap.xml`) and the `Sitemap:` line in `public/robots.txt`.

## Checks

GitHub Actions runs these on every push to `main` and every pull request:

- **CI** (`ci.yml`): type check, unit tests, build plus built-site check, a secret scan of new
  commits (Gitleaks), and `npm audit`. On pull requests, dependency review also blocks newly
  added packages with known high-severity vulnerabilities.
- **CodeQL** (`codeql.yml`): static analysis for security bugs, also weekly.
- **AWS docs sources** (`sources.yml`): weekly, and on pull requests that change lessons, checks
  that every cited AWS docs page still exists. AWS answers a missing page with a redirect, so
  a redirect fails the check: the page moved, and the lesson's facts deserve a fresh look.

The unit tests also enforce the content rules: every lesson is valid, cites only
docs.aws.amazon.com pages, uses no em or en dashes, and is in the test list.

Dependabot (`.github/dependabot.yml`) opens weekly update PRs for npm packages and for the
pinned GitHub Actions.

## How it's built

Astro (static) + React islands + TypeScript, SVG only (our own isometric projection), and
`motion` for flow animations. Lessons are data: a lesson is a folder in `src/lessons/` with a
typed `lesson.ts`. See [`docs/PLAN.md`](docs/PLAN.md) for the plan, the lesson schema and the
roadmap.

## Developer

Built block by block by **[@Maheesh09](https://github.com/Maheesh09)**. 🧊❤️

If IsoCloud helped you understand something, a ⭐ on the repo makes the developer's day.

## License

Code: [MIT](LICENSE). Lesson content (`src/lessons/**`): [CC BY 4.0](LICENSE-CONTENT).
