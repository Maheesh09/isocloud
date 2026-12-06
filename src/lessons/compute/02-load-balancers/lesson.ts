/**
 * Compute lesson 2: Application Load Balancer (single point of contact, two AZs, listener and
 * target group, health checks, security groups).
 *
 * Verified against the Elastic Load Balancing User Guide and the Application Load Balancers
 * guide on 2026-12-06. Each AWS statement below matches the page noted next to it in `sources`.
 * Re-verify if you change any claim. Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The load balancer is drawn as one block on the VPC. In AWS it runs in the subnets you pick,
 *   at least one per Availability Zone; step 4 says so.
 * - Each subnet plate stands for its Availability Zone (no separate AZ plates, to keep it light).
 * - Health checks are drawn as event dots from the load balancer to each server.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): two subnets stacked along gy on the left (AZ a behind,
 * AZ b in front), the load balancer and internet gateway on the middle row, the visitor on the right.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'compute',
  slug: 'load-balancers',
  order: 2,
  title: 'Load balancers',
  summary: 'Put two servers behind one address, and keep the site up when one of them dies.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Why one server is a single point of failure',
    'What an Application Load Balancer does',
    'How listeners and target groups fit together',
    'How health checks take a broken server out of service',
    'How to let only the load balancer reach your servers',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [10.6, 8] },
      { id: 'suba', kind: 'subnet', label: 'Subnet in AZ a', sublabel: '10.0.1.0/24', pos: [1.2, 0.8], size: [4.6, 2.8], parent: 'vpc' },
      { id: 'ec2a', kind: 'ec2', label: 'Web server A', sublabel: '10.0.1.10', pos: [3.2, 1.8], parent: 'suba' },
      { id: 'subb', kind: 'subnet', label: 'Subnet in AZ b', sublabel: '10.0.2.0/24', pos: [1.2, 4.4], size: [4.6, 2.8], parent: 'vpc' },
      { id: 'ec2b', kind: 'ec2', label: 'Web server B', sublabel: '10.0.2.10', pos: [3.2, 5.4], parent: 'subb' },
      { id: 'alb', kind: 'alb', label: 'Load balancer', sublabel: 'Application', pos: [7, 3.6], parent: 'vpc' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [9.4, 3.6], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'Visitors', sublabel: 'browsers', pos: [13.4, 3.6] },
    ],
    edges: [
      // Visitor to each server (skips the load balancer until it is shown).
      { id: 'a', from: 'user', to: 'ec2a', via: ['igw', 'alb'] },
      { id: 'b', from: 'user', to: 'ec2b', via: ['igw', 'alb'] },
      // Health checks from the load balancer.
      { id: 'hca', from: 'alb', to: 'ec2a' },
      { id: 'hcb', from: 'alb', to: 'ec2b' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'One server, doing its best',
      badge: 'setup',
      text:
        'Your site runs on **one** web server, like the one from the last lesson. Visitors send requests, and it answers. ' +
        'Life is good, as long as nothing goes wrong with that one server.',
      callout: { type: 'key-idea', text: 'Ask yourself: what happens to the site if this server stops working?' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'healthy', label: 'Servers taking traffic', value: '1 of 1' },
      ],
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'a', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      id: 'one-dies',
      title: 'The server goes down',
      badge: 'problem',
      text:
        'One afternoon the server crashes. Every request now arrives at a server that can’t answer, and the whole site is down. ' +
        'One server is a **single point of failure**: when it fails, everything fails with it.',
      metrics: [
        { id: 'site', label: 'Site up', value: 'No', tone: 'bad' },
        { id: 'healthy', label: 'Servers taking traffic', value: '0 of 1', tone: 'bad' },
      ],
      nodes: { ec2a: 'failed' },
      flows: [{ edge: 'a', kind: 'dropped', stopAt: 'ec2a', count: 2 }],
    },
    {
      // application-load-balancers (subnets in different AZs)
      id: 'second-server',
      title: 'A second server, in another zone',
      badge: 'build',
      text:
        'You restart the first server and add a **second** one. You put it in a subnet in a **different Availability Zone**, so one problem in one zone can’t take out both. ' +
        'But there’s a catch. Visitors only know server A’s address, so server B sits there doing nothing.',
      callout: { type: 'watch-out', text: 'Two servers only help if something spreads the requests between them, and stops sending them to a broken one.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'healthy', label: 'Servers taking traffic', value: '1 of 2', tone: 'warn' },
      ],
      show: ['ec2b'],
      nodes: { ec2b: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'a', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // introduction, application-load-balancers (DNS name, at least two AZs)
      id: 'alb',
      title: 'One front door: the load balancer',
      badge: 'fix',
      text:
        'So we add an **Application Load Balancer**. It becomes the **single point of contact** for visitors, and spreads incoming requests across your servers in several Availability Zones. ' +
        'It gets its own DNS name, and you point your domain at that instead of at a server. ' +
        'When you create it, you pick subnets in **at least two** Availability Zones, each one in a different zone.',
      callout: { type: 'key-idea', text: 'Visitors talk to the load balancer. The load balancer talks to your servers. Visitors never need to know which server answered.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'healthy', label: 'Servers taking traffic', value: '2 of 2', tone: 'good' },
      ],
      show: ['alb'],
      nodes: { alb: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 700 },
        { edge: 'a', kind: 'response', delayMs: 1800 },
        { edge: 'b', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // load-balancer-listeners, introduction, load-balancer-target-groups
      id: 'listener',
      title: 'Listener and target group',
      badge: 'build',
      text:
        'Inside, the load balancer has two parts you set up. A **listener** checks for connection requests on the protocol and port you choose, here HTTPS on port `443`. ' +
        'The listener has rules, and every listener has a **default rule** that runs last. Ours forwards requests to a **target group**. ' +
        'A target group is a list of **registered targets**, here our two EC2 instances, and it sends requests on to them.',
      callout: { type: 'try-it', text: 'Rules can also look at the request’s URL. For example, `/api` requests could go to a different target group from the rest of the site.' },
      nodes: { alb: 'highlight', ec2a: 'highlight', ec2b: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 700 },
        { edge: 'a', kind: 'response', delayMs: 1800 },
        { edge: 'b', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // target-group-health-checks (defaults table)
      id: 'health-checks',
      title: 'Health checks',
      badge: 'build',
      text:
        'How does the load balancer know a server is working? It asks. It regularly sends a **health check** request to every registered target. ' +
        'By default that’s an HTTP request for the path `/`, every **30 seconds**, and the answer must come back with status code `200`. ' +
        'A server that answers properly is **healthy**.',
      callout: { type: 'key-idea', text: 'Health checks are separate from visitors’ requests. They keep going even when no one is visiting.' },
      nodes: { alb: 'highlight' },
      flows: [
        { edge: 'hca', kind: 'event' },
        { edge: 'hcb', kind: 'event', delayMs: 300 },
        { edge: 'hca', kind: 'response', delayMs: 1300 },
        { edge: 'hcb', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // target-group-health-checks (UnhealthyThresholdCount, fail open)
      id: 'break-it',
      title: 'Break it: server A crashes again',
      badge: 'break',
      text:
        'Server A crashes again. Its health checks get no good answer. After **2** failures in a row (the default), the load balancer takes server A **out of service**. ' +
        'From then on, every visitor’s request goes to server B. ' +
        'Server A is still broken, but **the site stays up**. That’s the whole point.',
      callout: {
        type: 'watch-out',
        text: 'If **every** target fails its health checks, the load balancer sends requests to all of them anyway, healthy or not. AWS calls this **failing open**.',
      },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'healthy', label: 'Servers taking traffic', value: '1 of 2', tone: 'warn' },
      ],
      nodes: { ec2a: 'failed', ec2b: 'highlight' },
      flows: [
        { edge: 'hca', kind: 'dropped', stopAt: 'ec2a' },
        { edge: 'b', kind: 'request', delayMs: 500 },
        { edge: 'b', kind: 'request', delayMs: 1100 },
        { edge: 'b', kind: 'response', delayMs: 2100 },
        { edge: 'b', kind: 'response', delayMs: 2700 },
      ],
    },
    {
      // target-group-health-checks (HealthyThresholdCount), how-elastic-load-balancing-works
      id: 'fix-it',
      title: 'Fix it: back in service',
      badge: 'fix',
      text:
        'You fix server A. The health checks keep coming, and now they get good answers. After **5** successes in a row (the default), the load balancer puts server A **back in service**. ' +
        'Requests are shared between both servers again. You didn’t have to change anything on the load balancer.',
      callout: { type: 'try-it', text: 'Here you fixed the server by hand. In the next lesson, Auto Scaling replaces broken servers for you.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'healthy', label: 'Servers taking traffic', value: '2 of 2', tone: 'good' },
      ],
      nodes: { ec2a: 'highlight' },
      flows: [
        { edge: 'hca', kind: 'event' },
        { edge: 'hca', kind: 'response', delayMs: 1100 },
        { edge: 'a', kind: 'request', delayMs: 1500 },
        { edge: 'b', kind: 'request', delayMs: 2100 },
        { edge: 'a', kind: 'response', delayMs: 3100 },
        { edge: 'b', kind: 'response', delayMs: 3700 },
      ],
    },
    {
      // load-balancer-update-security-groups, application-load-balancers (security groups)
      id: 'lock-down',
      title: 'Only through the front door',
      badge: 'build',
      text:
        'One last thing. Your servers should take traffic **only** from the load balancer, not from anyone who finds their addresses. ' +
        'To do that, give the servers a security group whose inbound rule uses the **load balancer’s security group** as its source. ' +
        'The load balancer’s own security group must allow traffic on the listener port and the health check port.',
      callout: { type: 'key-idea', text: 'A security group rule can point at another security group instead of a range of addresses. Here it means “anything the load balancer sends me”.' },
      nodes: { alb: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 700 },
        { edge: 'a', kind: 'response', delayMs: 1800 },
        { edge: 'b', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'What the load balancer gives you',
      badge: 'recap',
      text:
        'An **Application Load Balancer** is one front door for many servers, spread across at least two Availability Zones. ' +
        'A **listener** takes requests on a port, and its rules forward them to a **target group** of servers. ' +
        '**Health checks** find broken servers, take them out of service, and bring them back once they recover. So one server failing no longer takes the site down.',
      callout: { type: 'try-it', text: 'Go back to step 7. Watch the health check fade at server A while visitors keep getting answers from server B.' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 700 },
        { edge: 'hca', kind: 'event', delayMs: 300 },
        { edge: 'a', kind: 'response', delayMs: 1800 },
        { edge: 'b', kind: 'response', delayMs: 2500 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'What is an Application Load Balancer?', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html' },
    { title: 'Application Load Balancers', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/application-load-balancers.html' },
    { title: 'Listeners for your Application Load Balancers', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-listeners.html' },
    { title: 'Target groups for your Application Load Balancers', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html' },
    { title: 'Health checks for Application Load Balancer target groups', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html' },
    { title: 'Security groups for your Application Load Balancer', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-update-security-groups.html' },
    { title: 'How Elastic Load Balancing works', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html' },
  ],
};

export default lesson;
