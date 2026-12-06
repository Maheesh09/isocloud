/**
 * Lesson 5: Private paths, with VPC peering and gateway endpoints.
 *
 * Verified against the Amazon VPC Peering Guide and the AWS PrivateLink Guide on 2026-12-06.
 * Each AWS statement below matches the page noted next to it in `sources`. Re-verify if you
 * change any claim. Voice: plain and human, no em or en dashes (see project memory).
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - "No route" is drawn as the dot fading at the server that sends it: nothing in its route table
 *   matches, so it never leaves.
 * - The gateway endpoint is drawn as a block on the VPC. In AWS it is a route target, not a
 *   server; step 8 says the route table is what sends traffic to it.
 * - The transitive-peering and overlapping-CIDR rules are stated in text only (no VPC C drawn).
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): VPC A on the left, the peering connection in the
 * middle, VPC B on the right, all on one row (gy ≈ 2). The endpoint sits on VPC A's front edge
 * with the S3 bucket straight in front of it.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'peering-and-endpoints',
  order: 5,
  title: 'VPC peering and endpoints',
  summary: 'Connect two VPCs, and reach S3 from a private subnet, without ever touching the public internet.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What a VPC peering connection is',
    'Why peering needs routes on both sides',
    'The two big peering rules: no overlap, no passing through',
    'How a gateway endpoint gets you to S3 privately',
    'What an endpoint can’t do',
  ],

  scene: {
    nodes: [
      { id: 'vpca', kind: 'vpc', label: 'VPC A', sublabel: '10.0.0.0/16', pos: [0, 0], size: [6.6, 5] },
      { id: 'suba', kind: 'subnet', label: 'Private subnet', sublabel: '10.0.1.0/24', pos: [1.2, 0.8], size: [4.4, 2.8], parent: 'vpca' },
      { id: 'app', kind: 'ec2', label: 'App server', sublabel: '10.0.1.10', pos: [3.2, 1.6], parent: 'suba' },
      { id: 'vpce', kind: 'endpoint', label: 'Gateway endpoint', sublabel: 'S3', pos: [3.2, 3.9], parent: 'vpca' },
      { id: 'pcx', kind: 'peering', label: 'Peering connection', sublabel: 'pcx-1111', pos: [7.6, 1.6] },
      { id: 'vpcb', kind: 'vpc', label: 'VPC B', sublabel: '10.1.0.0/16', pos: [12, 0], size: [6.6, 5] },
      { id: 'subb', kind: 'subnet', label: 'Private subnet', sublabel: '10.1.1.0/24', pos: [13.2, 0.8], size: [4.4, 2.8], parent: 'vpcb' },
      { id: 'srvb', kind: 'ec2', label: 'Team B server', sublabel: '10.1.1.20', pos: [15.4, 1.6], parent: 'subb' },
      { id: 's3', kind: 's3', label: 'S3 bucket', sublabel: 'same Region', pos: [3.2, 7.5] },
    ],
    edges: [
      // App server to Team B's server (skips the peering connection until it is shown).
      { id: 'ab', from: 'app', to: 'srvb', via: ['pcx'] },
      // Team B's reply on its own edge, so it can be stopped at its start.
      { id: 'ba', from: 'srvb', to: 'app', via: ['pcx'] },
      // App server to S3 (skips the endpoint until it is shown).
      { id: 's3', from: 'app', to: 's3', via: ['vpce'] },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Two private jobs',
      badge: 'setup',
      text:
        'Your app server lives in a private subnet in **VPC A**. It needs to do two things. ' +
        'Talk to a server that another team runs in **VPC B**, and read files from an **S3 bucket**. ' +
        'You want both to stay off the public internet. Right now, neither works.',
      callout: { type: 'key-idea', text: 'Watch the two dots. One heads for VPC B, the other for S3. Both fade out before they get anywhere.' },
      metrics: [
        { id: 'b', label: 'App → VPC B', value: 'No', tone: 'bad' },
        { id: 's3', label: 'App → S3', value: 'No', tone: 'bad' },
      ],
      flows: [
        { edge: 'ab', kind: 'dropped', stopAt: 'app' },
        { edge: 's3', kind: 'dropped', stopAt: 'app', delayMs: 700 },
      ],
    },
    {
      // what-is-vpc-peering, configure-subnets (lesson 2)
      id: 'separate',
      title: 'Two separate networks',
      badge: 'problem',
      text:
        'Each VPC is its own private network. The app server’s route table only has the local route, `10.0.0.0/16 → local`. ' +
        'Team B’s server is at `10.1.1.20`, which is outside that range. No route matches, so the request has nowhere to go.',
      callout: { type: 'key-idea', text: 'A route table only sends traffic to places it has a route for. Anything else goes nowhere.' },
      nodes: { vpca: 'highlight', vpcb: 'highlight' },
      flows: [{ edge: 'ab', kind: 'dropped', stopAt: 'app' }],
    },
    {
      // what-is-vpc-peering, vpc-peering-basics
      id: 'peering',
      title: 'A private link: VPC peering',
      badge: 'build',
      text:
        'A **VPC peering connection** is a network link between two VPCs. It lets them send traffic to each other using **private** IP addresses. ' +
        'One side sends a request, and the owner of the other VPC has to **accept** it before it becomes active. ' +
        'The two VPCs can belong to different AWS accounts, and they can even be in different Regions.',
      callout: { type: 'watch-out', text: 'The request still goes nowhere. A peering connection is just a link. Nothing uses it until a route table points to it.' },
      show: ['pcx'],
      nodes: { pcx: 'highlight' },
      flows: [{ edge: 'ab', kind: 'dropped', stopAt: 'app' }],
    },
    {
      // vpc-peering-routing, vpc-peering-basics, vpc-peering-security-groups
      id: 'routes',
      title: 'Routes on both sides',
      badge: 'fix',
      text:
        'Now we add routes, and we need them in **both** VPCs. In VPC A: `10.1.0.0/16 → pcx-1111`. In VPC B: `10.0.0.0/16 → pcx-1111`. ' +
        'We also make sure Team B’s security group allows traffic from VPC A. ' +
        'The request crosses the peering connection, and the reply comes back the same way.',
      callout: {
        type: 'key-idea',
        text: 'When both VPCs are in the same Region, a security group rule can point at a security group in the other VPC, instead of a range of addresses.',
      },
      metrics: [
        { id: 'b', label: 'App → VPC B', value: 'Yes', tone: 'good' },
        { id: 's3', label: 'App → S3', value: 'No', tone: 'bad' },
      ],
      nodes: { pcx: 'highlight', srvb: 'highlight' },
      flows: [
        { edge: 'ab', kind: 'request' },
        { edge: 'ab', kind: 'response', delayMs: 1700 },
      ],
    },
    {
      // vpc-peering-routing
      id: 'break-it',
      title: 'Break it: a one-way route',
      badge: 'break',
      text:
        'Say Team B never added their route. The request from VPC A still arrives, because VPC A has its route. ' +
        'But when Team B’s server replies, its route table has nothing for `10.0.0.0/16`. The reply has nowhere to go, so the app server never hears back.',
      callout: { type: 'watch-out', text: 'The owner of the other VPC has to add a route back to you as well. One side alone isn’t enough.' },
      metrics: [
        { id: 'b', label: 'App → VPC B', value: 'No reply', tone: 'bad' },
        { id: 's3', label: 'App → S3', value: 'No', tone: 'bad' },
      ],
      nodes: { vpcb: 'highlight', srvb: 'blocked' },
      flows: [
        { edge: 'ab', kind: 'request' },
        { edge: 'ba', kind: 'dropped', stopAt: 'srvb', delayMs: 1700 },
      ],
    },
    {
      // vpc-peering-basics (overlapping CIDRs, transitive peering), what-is-vpc-peering (pricing)
      id: 'rules',
      title: 'Fix it, and two rules to remember',
      badge: 'fix',
      text:
        'Team B adds the route and replies get through again. Two rules come with peering. ' +
        'First, the two VPCs’ address ranges **can’t overlap**. That’s why we gave them `10.0.0.0/16` and `10.1.0.0/16`. ' +
        'Second, peering **doesn’t pass traffic through**. If A peers with B, and A also peers with C, B still can’t reach C through A. B and C need their own peering connection.',
      callout: {
        type: 'key-idea',
        text: 'Creating a peering connection is free. Data that stays within one Availability Zone is free too. Data that crosses zones or Regions is charged.',
      },
      metrics: [
        { id: 'b', label: 'App → VPC B', value: 'Yes', tone: 'good' },
        { id: 's3', label: 'App → S3', value: 'No', tone: 'bad' },
      ],
      nodes: { pcx: 'highlight' },
      flows: [
        { edge: 'ab', kind: 'request' },
        { edge: 'ab', kind: 'response', delayMs: 1700 },
      ],
    },
    {
      // gateway-endpoints, nat-gateway-pricing (lesson 2)
      id: 's3-stuck',
      title: 'Now for S3',
      badge: 'problem',
      text:
        'Next job: reading files from S3. S3 isn’t inside your VPC, and the app server is in a private subnet with no way out. So the request goes nowhere. ' +
        'In lesson 2 you’d add a NAT gateway and an internet gateway. That works, but a NAT gateway costs money for every hour and every gigabyte. There’s a simpler way.',
      nodes: { app: 'highlight', s3: 'highlight' },
      flows: [{ edge: 's3', kind: 'dropped', stopAt: 'app' }],
    },
    {
      // gateway-endpoints, vpc-endpoints-s3
      id: 'endpoint',
      title: 'A private door to S3: the gateway endpoint',
      badge: 'fix',
      text:
        'We create a **gateway endpoint** for S3. It connects your VPC to S3 (or DynamoDB) **without** an internet gateway or a NAT device, and there’s **no extra charge** for it. ' +
        'When you create it, AWS adds a route to the route tables you pick. The destination is a **prefix list** (AWS’s list of S3 addresses for this Region), and the target is the endpoint. ' +
        'Every instance in subnets using those route tables now reaches S3 through the endpoint.',
      callout: { type: 'watch-out', text: 'A gateway endpoint only works in the Region where you created it, and only for S3 and DynamoDB.' },
      metrics: [
        { id: 'b', label: 'App → VPC B', value: 'Yes', tone: 'good' },
        { id: 's3', label: 'App → S3', value: 'Yes', tone: 'good' },
      ],
      show: ['vpce'],
      nodes: { vpce: 'highlight' },
      flows: [
        { edge: 's3', kind: 'request' },
        { edge: 's3', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // vpc-endpoints-s3 ("Endpoint connections cannot be extended out of a VPC"), vpc-peering-basics
      id: 'not-shared',
      title: 'Can VPC B use it too?',
      badge: 'problem',
      text:
        'Team B sees your endpoint and asks: can our server reach S3 through it, over the peering connection? No. ' +
        'An endpoint can’t be used from outside its own VPC. Resources on the other side of a peering connection, a VPN or a transit gateway can’t use it. ' +
        'If VPC B needs private access to S3, it needs a gateway endpoint of its own.',
      callout: { type: 'key-idea', text: 'Peering connects two VPCs. It doesn’t share everything that’s inside them.' },
      nodes: { srvb: 'highlight', vpce: 'highlight' },
      flows: [
        { edge: 's3', kind: 'request' },
        { edge: 's3', kind: 'response', delayMs: 1600 },
        { edge: 'ba', kind: 'dropped', stopAt: 'srvb', delayMs: 600 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Private paths, recapped',
      badge: 'recap',
      text:
        '**VPC peering** links two VPCs with private addresses. It needs a route on **both** sides, address ranges that don’t overlap, and its own connection for every pair of VPCs. ' +
        'A **gateway endpoint** gives a private subnet a route to S3 or DynamoDB with no internet gateway, no NAT and no extra charge. It only serves its own VPC.',
      callout: {
        type: 'try-it',
        text: 'Gateway endpoints only cover S3 and DynamoDB. Other AWS services use a different kind, the interface endpoint, which costs extra.',
      },
      flows: [
        { edge: 'ab', kind: 'request' },
        { edge: 'ab', kind: 'response', delayMs: 1700 },
        { edge: 's3', kind: 'request', delayMs: 500 },
        { edge: 's3', kind: 'response', delayMs: 2100 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'What is VPC peering?', url: 'https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html' },
    { title: 'VPC peering basics', url: 'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html' },
    { title: 'Update your route tables for a VPC peering connection', url: 'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-routing.html' },
    { title: 'Update your security groups to reference peer security groups', url: 'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-security-groups.html' },
    { title: 'Gateway endpoints', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html' },
    { title: 'Gateway endpoints for Amazon S3', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html' },
    { title: 'AWS PrivateLink concepts', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/concepts.html' },
  ],
};

export default lesson;
