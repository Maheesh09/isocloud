/**
 * Lesson 2 — Public vs private subnets, and NAT gateways.
 *
 * Verified against the AWS VPC User Guide on 2026-12-06. Each AWS statement below matches the
 * page noted next to it in `sources`; wording stays close to the docs. Re-verify if you change
 * any claim.
 *
 * Scope: a standard (zonal) public NAT gateway. AWS also offers regional NAT gateways (span AZs,
 * no public subnet needed); step 5 says so, and the lesson does not teach them.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - "Internet → app" is drawn as a dot stopping at the internet gateway. In reality the app
 *   server has only a private address, so nothing on the internet can even address it.
 * - "No route" (steps 1–5) is drawn as the dot fading at the app server: the traffic matches no
 *   route, so it never leaves.
 * - Route tables are not drawn as blocks (they are rules, not hops), as in lesson 1.
 *
 * Scene: public subnet (top row, gy ≈ 1–3) and private subnet (bottom row, gy ≈ 4–7) inside one
 * VPC; the internet gateway on the VPC edge, the internet outside it.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'private-subnets-nat',
  order: 2,
  title: 'Private subnets and NAT gateways',
  summary: 'Keep a server hidden from the internet but still let it download updates. You’ll use a private subnet and a NAT gateway.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What makes a subnet public or private',
    'Why a private instance can’t reach the internet on its own',
    'How a NAT gateway lets traffic out but not in',
    'Which route table needs which route',
    'NAT gateways, Availability Zones and cost',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [11, 7.6] },
      {
        id: 'public',
        kind: 'subnet',
        label: 'Public subnet',
        sublabel: '10.0.1.0/24',
        pos: [1.2, 0.6],
        size: [7.6, 2.8],
        parent: 'vpc',
      },
      {
        id: 'private',
        kind: 'subnet',
        label: 'Private subnet',
        sublabel: '10.0.2.0/24',
        pos: [1.2, 4],
        size: [7.6, 2.6],
        parent: 'vpc',
      },
      { id: 'web', kind: 'ec2', label: 'Web server', sublabel: '10.0.1.10', pos: [3.4, 1], parent: 'public' },
      { id: 'natgw', kind: 'natgw', label: 'NAT gateway', sublabel: 'Elastic IP', pos: [6.4, 2.1], parent: 'public' },
      { id: 'app', kind: 'ec2', label: 'App server', sublabel: '10.0.2.10', pos: [3.4, 4.8], parent: 'private' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [9.6, 1], parent: 'vpc' },
      { id: 'internet', kind: 'internet', label: 'Internet', sublabel: 'update server', pos: [13.2, 1] },
    ],
    edges: [
      // Requests from the internet to the public web server.
      { id: 'web', from: 'internet', to: 'web', via: ['igw'] },
      // Outbound from the private app server (skips the NAT gateway until it is shown).
      { id: 'out', from: 'app', to: 'internet', via: ['natgw', 'igw'] },
      // Someone on the internet trying to start a connection in (never gets past the gateway).
      { id: 'in', from: 'internet', to: 'igw' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Two servers, two needs',
      badge: 'setup',
      text:
        'Two servers share a VPC. The **web server** needs to be reachable from the internet. ' +
        'The **app server** runs your business logic, so nobody on the internet should be able to connect to it. ' +
        'But the app server still needs to reach out, for example to download security updates. Right now it can’t.',
      callout: { type: 'key-idea', text: 'Ask two questions about every server. Who can **start** a connection to it? And where can **it** connect to?' },
      metrics: [
        { id: 'in', label: 'Internet → app', value: 'Blocked', tone: 'good' },
        { id: 'out', label: 'App → internet', value: 'No', tone: 'bad' },
      ],
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
        { edge: 'out', kind: 'dropped', stopAt: 'app', delayMs: 800 },
      ],
    },
    {
      // configure-subnets, VPC_Route_Tables
      id: 'public-subnet',
      title: 'The public subnet',
      badge: 'build',
      text:
        'The web server lives in a **public subnet**. That just means its route table has a direct route to the internet gateway: `0.0.0.0/0 → internet gateway`. ' +
        'Things in a public subnet can reach the internet. ' +
        'Add a public IPv4 address and a security group that allows the traffic (you saw both in lesson 1), and requests from the internet reach the web server.',
      callout: { type: 'key-idea', text: '**Public subnet** means the subnet has a direct route to an internet gateway.' },
      nodes: { public: 'highlight', web: 'highlight', igw: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // configure-subnets, nat-gateway-scenarios (local route), vpc-ip-addressing
      id: 'private-subnet',
      title: 'The private subnet',
      badge: 'build',
      text:
        'The app server lives in a **private subnet**. Its route table has only the **local route**, `10.0.0.0/16 → local`, ' +
        'which lets things inside the VPC talk to each other using private addresses. There’s no route to the internet gateway. ' +
        'The app server also has only a private address, `10.0.2.10`, and private addresses can’t be reached over the internet. ' +
        'So nobody out there can connect to it. Good. That’s exactly what we want.',
      callout: { type: 'key-idea', text: '**Private subnet** means the subnet has no direct route to an internet gateway.' },
      nodes: { private: 'highlight', app: 'highlight' },
      flows: [{ edge: 'in', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // configure-subnets
      id: 'stuck-inside',
      title: 'Stuck inside',
      badge: 'problem',
      text:
        'Now the app server tries to download an update. Its route table only knows the local route, so there’s no rule for internet addresses. ' +
        'The request has nowhere to go and never leaves the instance. ' +
        'AWS’s answer: things in a private subnet need a **NAT device** to reach the internet.',
      callout: {
        type: 'watch-out',
        text: 'You could add `0.0.0.0/0 → internet gateway` here, but that would turn it into a **public** subnet. The opposite of what we want.',
      },
      metrics: [
        { id: 'in', label: 'Internet → app', value: 'Blocked', tone: 'good' },
        { id: 'out', label: 'App → internet', value: 'No', tone: 'bad' },
      ],
      nodes: { app: 'highlight' },
      flows: [{ edge: 'out', kind: 'dropped', stopAt: 'app' }],
    },
    {
      // vpc-nat-gateway, nat-gateways-regional
      id: 'nat-gateway',
      title: 'A NAT gateway',
      badge: 'build',
      text:
        'So we create a **NAT gateway**. NAT stands for Network Address Translation. ' +
        'It lets instances in a private subnet connect to things outside the VPC, while outside services can’t start a connection back to them. ' +
        'A public NAT gateway goes in a **public subnet**, and it needs an **Elastic IP address**, which you give it when you create it. ' +
        'The update still goes nowhere, though. The private subnet doesn’t have a route to the NAT gateway yet.',
      callout: {
        type: 'key-idea',
        text: 'AWS also offers **regional** NAT gateways. They spread across Availability Zones and don’t need a public subnet. This lesson uses the standard (zonal) kind.',
      },
      show: ['natgw'],
      nodes: { natgw: 'highlight' },
      flows: [{ edge: 'out', kind: 'dropped', stopAt: 'app' }],
    },
    {
      // nat-gateway-scenarios, vpc-nat-gateway
      id: 'route-to-nat',
      title: 'A route to the NAT gateway',
      badge: 'fix',
      text:
        'We add one route to the **private** subnet’s route table: `0.0.0.0/0 → NAT gateway`. ' +
        'Now the update request goes from the app server to the NAT gateway, then through the internet gateway and out to the internet. ' +
        'The reply comes back the same way.',
      callout: {
        type: 'key-idea',
        text: 'Here’s the trick. The NAT gateway swaps the instance’s private address for its own. The internet gateway then swaps that for the NAT gateway’s **Elastic IP address**. When the reply comes back, the addresses are swapped back to the instance’s.',
      },
      metrics: [
        { id: 'in', label: 'Internet → app', value: 'Blocked', tone: 'good' },
        { id: 'out', label: 'App → internet', value: 'Yes', tone: 'good' },
      ],
      nodes: { private: 'highlight', natgw: 'highlight' },
      flows: [
        { edge: 'out', kind: 'request' },
        { edge: 'out', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // vpc-nat-gateway, nat-gateway-scenarios
      id: 'one-way',
      title: 'Out, but not in',
      text:
        'So did the NAT gateway open a way in? No. With a NAT gateway, the connection always has to start from inside the VPC. ' +
        'The app server can start a download and get the reply. ' +
        'But it can’t receive a connection that someone on the internet tries to start.',
      callout: { type: 'try-it', text: 'Watch both dots. The update goes out and comes back. The connection from outside stops at the gateway.' },
      nodes: { app: 'highlight' },
      flows: [
        { edge: 'out', kind: 'request' },
        { edge: 'out', kind: 'response', delayMs: 1800 },
        { edge: 'in', kind: 'dropped', stopAt: 'igw', delayMs: 600 },
      ],
    },
    {
      // vpc-nat-gateway ("You route traffic from the NAT gateway to the internet gateway"), configure-subnets
      id: 'break-it',
      title: 'Break it: the public route',
      badge: 'break',
      text:
        'Now someone tidies up the **public** subnet’s route table and deletes `0.0.0.0/0 → internet gateway`. ' +
        'The NAT gateway can’t reach the internet by itself. It sends traffic on to the internet gateway, and that route is gone. ' +
        'So the update gets as far as the NAT gateway and stops. The “public” subnet isn’t public anymore.',
      callout: {
        type: 'watch-out',
        text: 'A NAT gateway needs **two** route tables set up right: the private subnet’s (pointing to the NAT gateway) and its own subnet’s (pointing to the internet gateway).',
      },
      metrics: [
        { id: 'in', label: 'Internet → app', value: 'Blocked', tone: 'good' },
        { id: 'out', label: 'App → internet', value: 'No', tone: 'bad' },
      ],
      nodes: { public: 'highlight', natgw: 'blocked' },
      flows: [{ edge: 'out', kind: 'blocked', stopAt: 'natgw' }],
    },
    {
      // nat-gateway-scenarios, nat-gateway-basics
      id: 'fix-it',
      title: 'Fix it, and plan for failure',
      badge: 'fix',
      text:
        'We put the route back, and updates flow again. ' +
        'One more thing worth knowing: each NAT gateway lives in one **Availability Zone**, with backup built in inside that zone. ' +
        'If servers in several zones share one NAT gateway and its zone goes down, the servers in the other zones lose internet access too.',
      callout: {
        type: 'watch-out',
        text: 'To be safe, create a NAT gateway in each Availability Zone, and send each zone’s traffic to the NAT gateway in that same zone.',
      },
      metrics: [
        { id: 'in', label: 'Internet → app', value: 'Blocked', tone: 'good' },
        { id: 'out', label: 'App → internet', value: 'Yes', tone: 'good' },
      ],
      nodes: { public: 'highlight' },
      flows: [
        { edge: 'out', kind: 'request' },
        { edge: 'out', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // nat-gateway-scenarios, nat-gateway-pricing
      id: 'recap',
      title: 'What it takes',
      badge: 'recap',
      text:
        'For a private server to reach the internet, you need **three things**: a NAT gateway in a public subnet, with an Elastic IP address; ' +
        'a `0.0.0.0/0 → NAT gateway` route in the private subnet’s route table; and a `0.0.0.0/0 → internet gateway` route in the public subnet’s route table. ' +
        'Traffic can go out and replies can come back, but the internet still can’t start a connection in.',
      callout: {
        type: 'watch-out',
        text: 'NAT gateways cost money. You pay for every hour one is available and for every gigabyte of data it processes.',
      },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
        { edge: 'out', kind: 'request', delayMs: 400 },
        { edge: 'out', kind: 'response', delayMs: 2200 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'NAT gateways', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html' },
    { title: 'NAT gateway basics', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html' },
    { title: 'NAT gateway use cases', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-scenarios.html' },
    { title: 'Regional NAT gateways', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html' },
    { title: 'Pricing for NAT gateways', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html' },
    { title: 'Subnets for your VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html' },
    { title: 'Configure route tables', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html' },
    { title: 'IP addressing for your VPCs and subnets', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-ip-addressing.html' },
  ],
};

export default lesson;
