# IsoCloud — Project Plan

> Free, no-login, open-source visual explainers of how AWS works inside.
> Tagline: **"See how the cloud works inside."**

---

## 1. Vision & positioning

**Problem.** Learners study AWS from text, slides, and static diagrams. Existing interactive
options (e.g. AWS Cloud Quest) sit behind sign-ups, are game-shaped (avatars, quests), and
mostly put you in the console instead of showing what happens *inside* the services.

**IsoCloud is:**
- A **visual explainer**, not a game. Open a link, press Next, understand.
- **Free forever and open source** (code MIT, lesson content CC BY 4.0).
- Focused on **cause and effect**: packets moving, rules blocking, failures happening, fixes working.

**Audience.** DevOps / cloud beginners, students, and engineers revising for interviews or
AWS certifications.

**Non-goals (for now).** Accounts, payments, real AWS sandboxes, quizzes with leaderboards,
non-AWS tools (Docker/K8s/Terraform come later), mobile apps.

---

## 2. Product principles
1. **Open the link and learn** — no login, loads fast, works on low-end devices.
2. **Cause and effect** — every lesson breaks something and fixes it.
3. **Accurate** — every AWS fact verified against AWS docs, with sources listed.
4. **Shareable** — every step has its own URL.
5. **Accessible** — keyboard controls, reduced motion, text that stands alone.

---

## 3. Curriculum (AWS-only, phase 1)

| # | Module | Lessons (draft) |
|---|---|---|
| 00 | Cloud basics | Regions & AZs · Shared responsibility · How you pay |
| 01 | IAM | Users, groups, roles · How a policy is evaluated · Roles for services |
| 02 | **Networking** (first) | Request to EC2 · Public vs private subnets & NAT · Security groups vs NACLs · Route 53 DNS · VPC peering & endpoints |
| 03 | Compute | EC2 basics · Load balancers (ALB) · Auto Scaling |
| 04 | Storage | S3 · EBS vs EFS · S3 storage classes & lifecycle |
| 05 | Databases | RDS & Multi-AZ · Read replicas · DynamoDB |
| 06 | Containers | ECR · ECS & Fargate · EKS overview |
| 07 | Serverless & events | Lambda · API Gateway · SQS · SNS · EventBridge |
| 08 | CI/CD | Push to deploy · Rolling vs blue/green vs canary · Rollbacks |
| 09 | Infrastructure as Code | CloudFormation · Terraform state & drift · CDK |
| 10 | Observability | CloudWatch metrics & alarms · Logs · X-Ray tracing |
| 11 | Whole systems | 3-tier web app · Breaking it on purpose (AZ failure, DB failover) |

**Start with Module 02 (Networking).** It's the most confusing topic for beginners, very
visual, and most later modules depend on it.

---

## 4. Lesson anatomy (UI)

Three screens per lesson: **intro → steps → end**.

```
/networking/request-to-ec2            intro: title, summary, time/level, "You'll learn",
                                      sources, preview of the scene, ONE button: Start lesson
/networking/request-to-ec2/1 … /10    the step player (below)
/networking/request-to-ec2/done       end: what you learned (ticked), sources, Next lesson

Step player (side-by-side):
┌──────────────────────────────────────────────────────────────────────────┐
│ ◆ IsoCloud / How a request reaches EC2              [≡ Lessons] [☀ ☾ ▭] │
├──────────────────────────────────────────────────┬───────────────────────┤
│ ● Reachable No  ● Stops at Gateway          ↻ ❚❚ │ STEP 3 OF 10          │
│                                                  │ ▬▬▬▬▬▬▬▭▭▭▭▭▭▭        │
│                                                  │ [build]               │
│            Isometric scene (SVG), large          │ Step title (h1)       │
│                                                  │ Step text …           │
│                                                  │ ✦ Key idea …          │
│                                                  │ (first visit) tip     │
│ ● request ● response                             │ [← Back] [Next: X  →] │
└──────────────────────────────────────────────────┴───────────────────────┘
```
- **Why this layout** (research, Dec 2026):
  - *Spatial contiguity* (Mayer): words sit next to the picture they explain — the step card is
    directly beside the scene; no navigation column in between.
  - *Coherence / signaling* (Mayer): one status line instead of metric cards; the legend shows
    only the dot kinds on screen this step; one accent colour = one primary action (Next).
  - *Segmenting* (Mayer) + staged disclosure: learner-paced steps behind Back/Next; the last
    step's Next becomes "Finish lesson".
  - **Back/Next never move**: pinned to the bottom of the step card, same position and size on
    every step (people click Next many times in a row — a stable target beats "right after the
    text"). Long step text scrolls inside the card, fades at the bottom while there is more,
    and resets to the top on each step. Phones: pinned to the bottom of the screen.
  - *Progressive disclosure*: the course list is a drawer ("Lessons") at every width.
  - *Contextual help over tutorials* (NN/g): one "New here? Press Next or →" tip on the first
    visit only (`localStorage['isocloud:hint-seen']`), no onboarding tour.
  - Explorables must guide attention, not drop you in a sandbox (Victor, Red Blob Games):
    highlighted nodes + "where the dot stops" do the guiding.
- Mobile (phones and portrait tablets): the scene is pinned under the top bar (sticky) while the
  step text scrolls with the page below it, so you read and watch at once (sticky-graphic
  pattern; no nested scroll box). Back/Next pinned to the bottom of the screen (thumb reach).
- Status chips, replay/pause and the legend have their own rows around the drawing at every
  width, so they never cover a node, however they wrap.
- Keyboard: ← → step · R replay · Space pause. URL per step: `/networking/request-to-ec2/3`.

---

## 5. Visual design — how the "3D" works

**Isometric 2.5D in SVG** (not real 3D).

1. **Projection.** Every node has grid coords `(gx, gy, z)`:
   ```ts
   x = (gx - gy) * TILE_W / 2
   y = (gx + gy) * TILE_H / 2 - z * LAYER_H
   ```
   Constants (`src/engine/iso.ts`): `TILE_W = 64`, `TILE_H = 32` (2:1, matches the stage grid),
   `LAYER_H = 16`. `pos` is the tile's north (top) corner; +gx runs down-right, +gy down-left.
2. **Blocks** (services) = 3 polygons: top (light), left (mid), right (dark) shade of the
   node's pastel category colour, clipped to a rounded outline with a dark stroke, standing on a
   soft pad. Short tag (later: icon) upright on the top face; name + sublabel in a pill below.
3. **Plates** (containers: Region, AZ, VPC, subnet) = flat raised slabs; nesting is shown by
   stacking (VPC plate → subnet plates → blocks on top).
   **Elevation rule** (`src/engine/layout.ts`): if `pos` has no `z`, the node sits on top of its
   `parent` (parent z + parent height); with no parent it sits on the ground. An explicit `z` wins.
   Kind → colour category and short tag live in `src/engine/kinds.ts`. Plate labels print flat
   along the plate's back-left edge (sublabel on a second line); block names sit in a pill under
   the block, above all shapes. Authoring tip: raised shapes hide what's just behind them, so keep
   a child plate ≥ 1 tile from its parent's back-left edge and keep blocks clear of plate labels.
4. **Depth sorting** by `gx + gy` (then `z`) so overlaps draw correctly. Plates are drawn
   first (outer → inner by `parent` nesting, then `z`, then `gx + gy`), then blocks
   (`gx + gy`, then `z`). Ties break by `id` (`src/engine/depth.ts`).
5. **Flows** = small dots moving along SVG paths between nodes. Kinds: request, response,
   event, blocked (turns red and bounces at the blocking node), dropped.
   Edges route along the iso axes (L-shaped: gx first, then gy) through `via` nodes and are
   trimmed at block pads (`src/engine/paths.ts`). A dot loops a 0→1 cycle; `flowFrame()` in
   `src/engine/flow.ts` maps progress → position/opacity/scale. Responses run the edge in
   reverse. `stopAt` must be a node on the edge (from, via or to). Draw order: plates → edges →
   dots → blocks → pills, so dots vanish into blocks they pass through. Server render and
   reduced motion show each dot's settled end state. `Flow.edge` takes one edge id for now
   (chains not implemented yet).
6. **Node states**: normal, highlighted, dimmed, hidden, failed, blocked.
7. **Camera**: fixed per step with smooth pan/zoom (CSS transform on the scene group).
8. **Style**: our own identity (do NOT copy designed-to-scale's look). Use the
   `frontend-design` plugin to choose palette + type. Current direction: chunky pastel blocks
   with ink outlines, rounded cards, pill chips, highlighter yellow for "you are here".
   **Themes:** dark "control room" is the default (near-black `#0a0d14`, cool-neutral panels, no
   saturated blue); light "soft drafting table" (cream paper). A Light / Dark / System toggle in
   the top bar stores the choice in `localStorage['isocloud:theme']`; an inline script in
   `BaseLayout` sets `<html data-theme>` before first paint (no flash), "system" follows the OS
   live, and without JS the page is dark. CSS reads `data-theme` only — never
   `prefers-color-scheme`. Logic: `src/scripts/theme.ts`. Fonts: Gabarito (headings), Atkinson
   Hyperlegible Next (body), Martian Mono (labels, data). Tokens: `src/styles/tokens.css`.
   Category colours (draft):
   compute = orange, networking = purple, storage = green, database = blue,
   security = red, integration = pink, management = teal.
9. **Performance**: SVG only, no WebGL; animate `transform`/`opacity`; cap concurrent dots.

---

## 6. Lesson schema (draft v0 — lives in `src/engine/types.ts`)

```ts
export type NodeKind =
  | 'user' | 'internet'
  | 'region' | 'az' | 'vpc' | 'subnet'                       // plates
  | 'igw' | 'natgw' | 'route-table' | 'sg' | 'nacl'          // networking
  | 'route53' | 'dns'                                        // DNS (Route 53 name servers; any other DNS server)
  | 'endpoint' | 'peering'                                   // private paths (VPC endpoint; VPC peering connection)
  | 'iam-user' | 'iam-group' | 'iam-role' | 'iam-policy'    // IAM identities and the policies attached to them
  | 'ec2' | 'alb' | 'asg' | 'lambda'                         // compute
  | 's3' | 'ebs' | 'rds' | 'dynamodb'                        // storage / db
  | 'sqs' | 'sns' | 'eventbridge' | 'cloudwatch';            // integration / ops

export type NodeState = 'normal' | 'highlight' | 'dim' | 'hidden' | 'failed' | 'blocked';

export interface SceneNode {
  id: string;
  kind: NodeKind;
  label: string;
  sublabel?: string;            // e.g. "10.0.1.0/24", "i-0abc…"
  pos: [gx: number, gy: number, z?: number];
  size?: [w: number, d: number]; // plates only (in tiles)
  parent?: string;              // plate it sits on
}

export interface SceneEdge {
  id: string;
  from: string;
  to: string;
  via?: string[];               // intermediate node ids the path passes through
}

export type FlowKind = 'request' | 'response' | 'event' | 'blocked' | 'dropped';

export interface Flow {
  edge: string;                 // edge id (or chain of edges, in order)
  kind: FlowKind;
  count?: number;               // dots to send (default 1)
  stopAt?: string;              // node id where a blocked flow stops
  delayMs?: number;
}

export interface Metric {
  id: string;
  label: string;                // "Reachable", "Blocked at"
  value: string;                // "No", "Security group"
  tone?: 'neutral' | 'good' | 'bad' | 'warn';
}

export interface Callout {
  type: 'key-idea' | 'watch-out' | 'try-it';
  text: string;
}

export interface Step {
  id: string;                   // slug used in timeline label
  title: string;
  badge?: 'setup' | 'problem' | 'build' | 'break' | 'fix' | 'recap';
  text: string;                 // must stand alone without the animation
  callout?: Callout;
  metrics?: Metric[];
  nodes?: Record<string, NodeState>;   // state overrides for this step
  show?: string[];              // node ids that appear this step
  flows?: Flow[];
  focus?: string[];             // camera centres on these nodes
}

export interface Lesson {
  module: string;               // "networking"
  slug: string;                 // "request-to-ec2"
  order: number;
  title: string;
  summary: string;
  minutes: number;
  level: 'beginner' | 'intermediate' | 'advanced';
  outcomes: string[];           // "You'll learn" checklist
  scene: { nodes: SceneNode[]; edges: SceneEdge[] };
  steps: Step[];
  sources: { title: string; url: string }[];   // AWS docs used to verify facts
}
```
Rule: schema changes need a reason ("lesson X can't express Y") and must keep old lessons valid.

**How the player reads a lesson** (`src/engine/player.ts`, no schema change):
- `show`: a node listed in some step's `show` is hidden before that step and visible after it.
  Nodes never listed are visible from step 1. A hidden node's children rest on the nearest
  visible ancestor (`visibleTree`), and edges skip hidden `via` nodes.
- `nodes`: state overrides for that step only (win over `show`).
- `metrics`: a step without `metrics` keeps showing the most recent earlier step's.
- `text` and `callout.text` support `**bold**` (key terms, shown with a highlighter underline)
  and `` `code` `` (addresses, CIDRs, rules). Nothing else; unmatched markers stay literal.
- Node icons are our own stroke pictograms in `src/components/nodes/icons.ts` (no AWS logos).
- Timeline and "Next:" labels come from the step `id` ("route-table" → "Route table",
  known acronyms upper-cased), so keep ids short.
- `validateLesson()` (`src/engine/validate.ts`) checks references; `src/lessons/lessons.test.ts`
  runs it on every lesson — add new lessons to that list.

---

## 7. Architecture

```
lesson.ts (data) ──► StepPlayer (state: current step, playing, URL sync)
                          │
                          ├─► Scene (SVG)  ──► Plate / Block (per node, sorted by depth)
                          │                └─► FlowLayer (animated dots on edge paths)
                          ├─► MetricCards
                          ├─► StepPanel (title, text, callout, Back/Next)
                          └─► StepTimeline
```
- **Routing**: `src/pages/[module]/[lesson]/[step].astro` with `getStaticPaths()` built from
  all lessons → every step is a prerendered page (SEO + shareable). The scene is a React
  island (`client:load`) that receives the lesson + starting step.
- **Lesson registry**: `src/lessons/index.ts` exports all lessons (import.meta.glob);
  module order/colours in `src/lessons/modules.ts`.
- **One island per lesson page**: `StepPlayer` renders the lesson card and the step panel
  (Astro islands are `display: contents`, so both sit in the layout grid). The lesson header
  and "You'll learn" card are static Astro passed in as slots. Step changes use
  `history.pushState` (no reload); Back/Next/timeline are real links, so they work without JS.
- **Accessibility & small screens** (task 8):
  - All text/background token pairs meet WCAG AA (≥ 4.5:1) in light and dark.
  - Skip link first in Tab order; visible focus on every Tab stop; one `h1`, no skipped levels;
    the step text is a polite live region; the scene SVG has a text alternative.
  - Phones (< 760px, or < 1100px portrait): the drawing is sized to fill the stage's height
    (up to 760px wide) and pans sideways when wider; the stage scrolls to the step's highlighted
    nodes plus its active flows (if they fit), and is focusable/named and shows "swipe" only
    when it scrolls. On a new step the page brings the text's top back into view.
  - Course drawer: native popover (Esc / click-outside close); focus moves to the current lesson.
  - Reduced motion: dots show their end state, CSS animations off, scrolling is instant.
  - Fonts load without blocking first paint.
- **Progress**: `localStorage['isocloud:progress']` = `{ [lessonKey]: completedSteps[] }`.
- **Engine purity**: `iso.ts`, `depth.ts`, `paths.ts` are pure functions → easy to unit test.

---

## 8. Roadmap

### P0 — Engine + first lesson (goal: one polished lesson end-to-end)
| # | Task | Done when | Commit |
|---|---|---|---|
| 0 | Folder structure, CLAUDE.md, PLAN.md, licenses | Repo matches structure | `docs: add project plan and Claude instructions` |
| 1 | Design tokens + base layout (use frontend-design) | Palette, fonts, CSS vars, empty 3-column layout | `feat(ui): design tokens and lesson layout shell` |
| 2 | Engine types + iso math | `types.ts`, `iso.ts`, `depth.ts` with tests | `feat(engine): lesson schema and isometric projection` |
| 3 | Block + Plate renderers | Static scene: VPC plate, subnet plate, EC2 block | `feat(engine): render isometric blocks and plates` |
| 4 | Edges + Flow animation | Dots travel user→EC2; blocked flow stops red | `feat(engine): animate request flows along edges` |
| 5 | StepPlayer + URL sync + keyboard | Next/Back/Replay/Pause, `/…/3` deep links | `feat(player): step navigation with shareable URLs` |
| 6 | UI panels | Metrics, step panel, callouts, timeline, legend | `feat(ui): metrics, step panel and timeline` |
| 7 | Lesson 1 content | All 10 steps, sources verified | `content(networking): add request-to-ec2 lesson` |
| 8 | Responsive + reduced motion + a11y pass | Works on phone; keyboard; Lighthouse ≥ 90 | `fix(a11y): reduced motion and keyboard support` |
| 9 | Deploy | Live on Vercel/Cloudflare | `chore: deploy configuration` |

### P1 — Networking module + launch
- Lessons 2–5 of Networking (all done: `private-subnets-nat`, `security-groups-vs-nacls`, `route53-dns`, `peering-and-endpoints`, verified 2026-12-06; lesson voice: plain, human, no dashes). ~~Home page~~ (done: hero with a live scene, how it works, lesson list — `src/pages/index.astro`), module page, progress sidebar, footer disclaimer.
- README with GIF, CONTRIBUTING.md (how to add a lesson).
- Launch: r/aws, r/devops, LinkedIn, Medium article "How I built IsoCloud".
- **Gate:** only continue if real people use it (analytics: privacy-friendly, e.g. Plausible/Umami).

### P2 — Expand
- IAM, Compute, CI/CD modules (~20 lessons). Compute started: `ec2-basics`, `load-balancers`, `auto-scaling` (done, verified 2026-12-06; no schema change). Cloud basics done: `regions-and-azs`, `shared-responsibility`, `how-you-pay`. IAM done: `users-groups-roles`, `policy-evaluation`, `roles-for-services` (verified 2026-12-06; added IAM node kinds). Storage started: `s3-basics`, `ebs-volumes-snapshots`, `storage-classes-lifecycle` (verified 2026-12-06; no schema change). EBS vs EFS still needs an `efs` node kind. Databases done: `rds-multi-az`, `read-replicas`, `dynamodb` (verified 2026-12-07; no schema change). Serverless & events started: `lambda-basics`, `sqs-queues`, `sns-fanout`, `eventbridge-rules` (verified 2026-12-07; no schema change). Observability started: `metrics-and-alarms`, `cloudwatch-logs` (verified 2026-12-07; no schema change); X-Ray tracing still needs a node kind. Containers and API Gateway still need node kinds (ECR, ECS/Fargate, EKS, API Gateway). Search (Ctrl+K). Cheatsheets.

### P3 — Community
- Contribution guide polished, lesson template, `lesson-author` Claude skill, good-first-issues.

---

## 9. Lesson 1 outline — "How a request reaches your EC2 instance"

Module: networking · Level: beginner · ~10 min
Outcomes: VPC & subnets · Internet Gateway · route tables · public IPs · security groups vs NACLs

| # | Step id | Badge | What happens (scene) | Teaching point |
|---|---|---|---|---|
| 1 | `the-goal` | setup | User → Internet → (cloud) → EC2 web server. Request fails. Metric: Reachable = No | Goal: load a website on EC2. Why can't we reach it? |
| 2 | `vpc` | build | VPC plate appears (10.0.0.0/16) around the instance | A VPC is your own private, isolated network in a Region. Nothing gets in by default. |
| 3 | `subnet` | build | Subnet plate (10.0.1.0/24) in one AZ; EC2 sits on it with a private IP | A subnet is a slice of the VPC's IP range and lives in exactly one AZ. |
| 4 | `igw` | build | Internet Gateway attaches to the VPC edge. Request still dropped | The IGW is the VPC's door to the internet — but traffic still needs a route to it. |
| 5 | `route-table` | fix | Route table shows `10.0.0.0/16 → local` and adds `0.0.0.0/0 → igw` | A subnet whose route table sends 0.0.0.0/0 to an IGW is a *public subnet*. |
| 6 | `public-ip` | fix | Instance gets a public IPv4; IGW maps public ↔ private | Without a public IP (or Elastic IP), the internet can't address the instance. |
| 7 | `security-group` | break → fix | Request reaches the instance but is blocked by SG (red). Add inbound 443 from 0.0.0.0/0 → passes; response returns automatically | SGs are instance-level, allow-only, and **stateful**: return traffic is allowed automatically. |
| 8 | `nacl` | build | NACL at subnet edge; default NACL allows all | NACLs are subnet-level, **stateless**, ordered rules with allow *and* deny; custom ones need outbound rules for return traffic (ephemeral ports). |
| 9 | `round-trip` | recap | Full request + response path animates; metrics: Reachable = Yes | Request path: user → IGW → NACL → SG → EC2, and back. The route table is not a hop: it is the rules that decide where traffic goes. |
| 10 | `recap` | recap | Checklist overlay of "what breaks it" | No IGW · no route · no public IP · SG closed · NACL deny. |

**Status: verified 2026-12-06** against 16 AWS VPC User Guide pages (listed in the lesson's
`sources` and shown on every step page). Corrections made while verifying:
- A new VPC is not "isolated by default" in general (the default VPC includes an internet
  gateway, and the VPC wizard can add one) — the text now says *our* VPC has no gateway yet.
- "Every instance has at least one security group" is not in the docs — replaced with the
  documented fact that a new security group has no inbound rules.
- NACL return traffic: the docs tie the ephemeral-port rule to direction — for a web server
  receiving requests it is an **outbound** rule.
- Public subnet = a subnet with a **direct** route to an internet gateway.
- The route table is not a hop on the path (row 9 above).

---

## 10. Claude Code setup
- **Model:** `/model opusplan` (Opus plans, Sonnet builds). Use `fable` only for very hard design work.
- **Plugins:** frontend-design, feature-dev, code-review (official marketplace).
- **MCP:** Context7 (current library docs), Playwright or chrome-devtools (visual checks),
  AWS Documentation MCP (fact checks).
- **Session rhythm:** one roadmap task per session → plan mode → approve → build →
  `npm run build` → check in browser → commit → `/clear`.

---

## 11. Open-source setup
- `LICENSE` (MIT) for code; `LICENSE-CONTENT` (CC BY 4.0) for `src/lessons/**`.
- `README.md`: what/why, GIF, run locally, how to contribute.
- `CONTRIBUTING.md`: how to add a lesson (copy template folder, fill `lesson.ts`, cite sources).
- Footer + README: "Not affiliated with or endorsed by Amazon Web Services."