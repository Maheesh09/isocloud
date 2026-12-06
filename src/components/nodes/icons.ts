/**
 * Node pictograms: our own simple stroke icons on a 24×24 grid (no AWS logos or brand marks).
 * Drawn upright on a block's top face. Plates have no icon.
 * Each value is SVG path data, stroked (fill: none), round caps and joins.
 */
import type { NodeKind } from '../../engine/types.ts';

export const NODE_ICONS: Record<NodeKind, string | null> = {
  // people & outside world
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21a7 7 0 0 1 14 0',
  internet:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z',

  // plates
  region: null,
  az: null,
  vpc: null,
  subnet: null,

  // networking
  igw: 'M5 21V10a7 7 0 0 1 14 0v11M9 21v-6h6v6M3 21h18', // arched gateway with a door
  natgw: 'M4 8h14l-3-3M20 16H6l3 3', // two-way swap
  'route-table': 'M12 3v18M12 5h6l2.5 2.5L18 10h-6M12 13H6l-2.5 2.5L6 18h6', // signpost
  sg: 'M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3ZM9 12l2 2 4-4', // shield + tick
  nacl: 'M4 5h16l-6 7v6l-4 2v-8L4 5Z', // filter funnel
  route53: 'M4 6h16M4 12h16M4 18h16M7 6v.01M7 12v.01M7 18v.01M13 6h4M13 12h4M13 18h4', // phone-book / directory listing
  dns: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 11v4M6 21v-3h12v3M6 18v-1M18 18v-1M12 15v3', // name server tree
  endpoint: 'M4 12h6M14 12h6M10 8v8h4V8h-4ZM17 9l3 3-3 3', // plug: a private socket into a service
  peering: 'M8 12a4 4 0 1 1-4-4M16 12a4 4 0 1 0 4-4M8 12h8', // two linked rings

  // identity (IAM)
  'iam-user': 'M4 5h16v14H4zM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 16a3 3 0 0 1 6 0M14 9h4M14 13h3', // ID card
  'iam-group': 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a6 6 0 0 1 3 6', // two people
  'iam-role': 'M4 16h16M6 16a6 6 0 0 1 12 0M12 7V5M10 10v-2M14 10v-2M8 20h8', // hard hat: a job anyone can put on
  'iam-policy': 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7M9 8h3', // document with rules

  // compute
  ec2:
    'M5 4h14a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM5 14h14a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM8 7h.01M8 17h.01', // server
  alb: 'M3 12h6M9 12l4-6h7M9 12l4 6h7M9 12h11', // one in, three out
  asg: 'M9 9h11v11H9zM5 15H4V4h11v1M14.5 12v5M12 14.5h5', // stacked + plus
  lambda: 'M6 20l6-11M8 4h3l7 16', // λ

  // storage & databases
  s3: 'M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3ZM4 6l2 13c.3 1.2 2.9 2 6 2s5.7-.8 6-2l2-13', // bucket
  ebs: 'M5 7h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM8 12h.01M12 12h5', // drive
  rds: 'M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3ZM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', // cylinder
  dynamodb: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', // table

  // integration & ops
  sqs: 'M3 8h4v8H3zM10 8h4v8h-4zM17 8h4v8h-4z', // queue of messages
  sns: 'M3 10v4h4l6 4V6L7 10H3ZM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11', // megaphone
  eventbridge:
    'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 10V4M12 20v-6M10.3 13l-5.2 3M18.9 8l-5.2 3M13.7 13l5.2 3M5.1 8l5.2 3', // hub
  cloudwatch: 'M3 3v18h18M7 15l4-4 3 3 5-6', // chart
};
