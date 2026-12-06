/**
 * Lesson schema v0. Source of truth: docs/PLAN.md §6.
 * Change only with a reason ("lesson X can't express Y"), keep old lessons valid,
 * and update PLAN.md §6 in the same change.
 */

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

/** Kinds drawn as flat slabs (containers) rather than blocks. */
export const PLATE_KINDS = ['region', 'az', 'vpc', 'subnet'] as const satisfies readonly NodeKind[];
export type PlateKind = (typeof PLATE_KINDS)[number];

export function isPlateKind(kind: NodeKind): kind is PlateKind {
  return (PLATE_KINDS as readonly NodeKind[]).includes(kind);
}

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
