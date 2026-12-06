/**
 * Lesson 1 — How a request reaches your EC2 instance.
 *
 * DRAFT (roadmap task 5): written from the PLAN §9 outline so the step player has real data.
 * Every AWS claim and every source URL below must be verified against AWS documentation in
 * roadmap task 7 before this lesson ships.
 *
 * Scene: one straight request row at gy = 1.7, from the user (right) to the web server (left).
 * Nodes appear step by step via `show`; the single edge skips nodes that are not shown yet.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'request-to-ec2',
  order: 1,
  title: 'How a request reaches EC2',
  summary: 'Follow one request from a browser to a web server inside your VPC — and see every place it can get stuck.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What a VPC and a subnet are',
    'What an internet gateway does',
    'How a route makes a subnet public',
    'Why an instance needs a public IP',
    'Security groups vs network ACLs',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [10.8, 5] },
      {
        id: 'subnet',
        kind: 'subnet',
        label: 'Subnet',
        sublabel: '10.0.1.0/24',
        pos: [1.2, 0.8],
        size: [7.6, 3.4],
        parent: 'vpc',
      },
      { id: 'ec2', kind: 'ec2', label: 'Web server', sublabel: '10.0.1.10', pos: [2.8, 1.7], parent: 'subnet' },
      { id: 'sg', kind: 'sg', label: 'Security group', pos: [5.2, 1.7], parent: 'subnet' },
      { id: 'nacl', kind: 'nacl', label: 'Network ACL', pos: [7.6, 1.7], parent: 'subnet' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [9.4, 1.7], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'User', sublabel: 'browser', pos: [13.2, 1.7] },
    ],
    edges: [{ id: 'web', from: 'user', to: 'ec2', via: ['igw', 'nacl', 'sg'] }],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'The goal',
      badge: 'setup',
      text:
        'You have a web server running on an EC2 instance. A user opens its address in a browser and waits… and nothing loads. ' +
        'Over the next steps we will build everything the request needs to get in, one piece at a time.',
      callout: { type: 'key-idea', text: 'Watch the dot. Where it stops is where the request is stuck.' },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'No', tone: 'bad' },
        { id: 'stops', label: 'Stops at', value: '—' },
      ],
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'ec2' }],
    },
    {
      id: 'vpc',
      title: 'Your own network: the VPC',
      badge: 'build',
      text:
        'The instance lives inside a **VPC**: your own private, isolated network in one AWS Region. ' +
        'This one uses the address range `10.0.0.0/16`. A VPC you create starts with no connection to the internet, so the request still cannot get in.',
      callout: { type: 'key-idea', text: 'Isolated by default. You decide what can get in.' },
      show: ['vpc'],
      nodes: { vpc: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'ec2' }],
    },
    {
      id: 'subnet',
      title: 'A slice of the network: the subnet',
      badge: 'build',
      text:
        'A **subnet** is a smaller slice of the VPC’s address range — here `10.0.1.0/24`. Each subnet lives in exactly one **Availability Zone**. ' +
        'The instance sits in this subnet and gets a **private IP address** from it: `10.0.1.10`.',
      show: ['subnet'],
      nodes: { subnet: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'ec2' }],
    },
    {
      id: 'igw',
      title: 'A door to the internet',
      badge: 'build',
      text:
        'An **internet gateway** lets traffic flow between the VPC and the internet. We attach one to the VPC. ' +
        'The request now reaches the gateway — and stops there. A door is not enough: the subnet also needs a **route** that sends internet traffic through it.',
      callout: { type: 'watch-out', text: 'A VPC can have only one internet gateway attached at a time.' },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'No', tone: 'bad' },
        { id: 'stops', label: 'Stops at', value: 'Internet gateway' },
      ],
      show: ['igw'],
      nodes: { igw: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      id: 'route-table',
      title: 'A route to the gateway',
      badge: 'fix',
      text:
        'Every subnet is associated with a **route table**. It already has a local route, `10.0.0.0/16 → local`, so resources inside the VPC can reach each other. ' +
        'We add a second route: `0.0.0.0/0 → internet gateway`. A subnet whose route table has a route to an internet gateway is called a **public subnet**. ' +
        'The request still stops at the gateway, though: the instance only has a private address.',
      callout: { type: 'key-idea', text: '**Public subnet** = a subnet with a route to an internet gateway.' },
      nodes: { subnet: 'highlight', igw: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      id: 'public-ip',
      title: 'An address the internet can reach',
      badge: 'fix',
      text:
        'To be reached from the internet, the instance needs a public address. We give it a **public IPv4 address** (an **Elastic IP** also works). ' +
        'The internet gateway translates between that public address and the instance’s private one. ' +
        'Now the request gets through the gateway… and is stopped right at the instance.',
      callout: { type: 'watch-out', text: 'Private addresses like `10.0.1.10` cannot be reached from the internet.' },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'No', tone: 'bad' },
        { id: 'stops', label: 'Stops at', value: 'The instance' },
      ],
      nodes: { ec2: 'highlight' },
      flows: [{ edge: 'web', kind: 'blocked', stopAt: 'ec2' }],
    },
    {
      id: 'security-group',
      title: 'The instance’s firewall: security groups',
      badge: 'fix',
      text:
        'Every instance has at least one **security group**: a firewall around the instance. Security groups only have **allow rules**, ' +
        'and this one allowed no inbound web traffic, so the request was blocked. ' +
        'We add an inbound rule: HTTPS (port `443`) from `0.0.0.0/0`. Now the request reaches the server, and the response goes back out.',
      callout: {
        type: 'key-idea',
        text: 'Security groups are **stateful**: if a request is allowed in, its response is allowed out automatically.',
      },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'Yes', tone: 'good' },
        { id: 'stops', label: 'Stops at', value: '—' },
      ],
      show: ['sg'],
      nodes: { sg: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      id: 'nacl',
      title: 'The subnet’s filter: network ACLs',
      badge: 'build',
      text:
        'There is one more filter, at the edge of the subnet: the **network ACL**. Network ACLs are **stateless**, and their numbered rules can **allow or deny**, checked in order from the lowest number. ' +
        'The default network ACL allows all traffic in and out, so nothing changes here.',
      callout: {
        type: 'watch-out',
        text: 'A custom network ACL **denies everything** until you add rules. Because it is stateless, you must also allow the response going out (on ephemeral ports).',
      },
      show: ['nacl'],
      nodes: { nacl: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      id: 'round-trip',
      title: 'The full round trip',
      badge: 'recap',
      text:
        'Here is the whole trip. The request comes from the internet through the internet gateway, passes the network ACL at the subnet edge and the security group at the instance, ' +
        'and reaches the web server. The response goes back the same way.',
      callout: {
        type: 'key-idea',
        text: 'The route table is not a stop on the path. It is the map that tells traffic where to go.',
      },
      flows: [
        { edge: 'web', kind: 'request', count: 2 },
        { edge: 'web', kind: 'response', count: 2, delayMs: 1600 },
      ],
    },
    {
      id: 'recap',
      title: 'What breaks it',
      badge: 'recap',
      text:
        '**Five things** must all be right for the page to load: an internet gateway attached to the VPC; a `0.0.0.0/0` route to it in the subnet’s route table; ' +
        'a public IP on the instance; a security group rule that allows the traffic; and a network ACL that allows it in and out. If any one is missing, the request stops.',
      callout: { type: 'try-it', text: 'Go back to any step and watch where the dot stops.' },
    },
  ],

  // To verify in roadmap task 7 (AWS VPC User Guide).
  sources: [
    { title: 'How Amazon VPC works', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/how-it-works.html' },
    { title: 'Subnets for your VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html' },
    { title: 'Internet gateways', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html' },
    { title: 'Route tables', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html' },
    { title: 'Security groups', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html' },
    { title: 'Network ACLs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html' },
  ],
};

export default lesson;
