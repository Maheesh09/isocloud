/**
 * Compute lesson 3: Amazon EC2 Auto Scaling (group, launch template, min/desired/max, health
 * replacement, target tracking, hitting the maximum, scaling in).
 *
 * Verified against the Amazon EC2 Auto Scaling User Guide on 2026-12-06. Each AWS statement below
 * matches the page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The Auto Scaling group and CloudWatch are drawn as blocks in front of the VPC. Neither is a
 *   server in the VPC; the group is a logical grouping of instances.
 * - New instances simply appear. The replacement for server B1 takes B1's spot (B1 is hidden from
 *   then on), the same trick the Route 53 lesson uses for its new server.
 * - CPU percentages are illustrative numbers, not output from a real group.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): lesson 2's layout with two servers per subnet, plus the
 * group and CloudWatch on one row in front (gy 11) so the alarm's dot runs straight between them.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'compute',
  slug: 'auto-scaling',
  order: 3,
  title: 'Auto Scaling',
  summary: 'Let AWS replace broken servers and add or remove servers as traffic rises and falls.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What an Auto Scaling group and a launch template are',
    'What minimum, desired and maximum capacity mean',
    'How a broken server gets replaced on its own',
    'How target tracking adds and removes servers',
    'What happens when you hit the maximum',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [12.6, 8.4] },
      { id: 'suba', kind: 'subnet', label: 'Subnet in AZ a', sublabel: '10.0.1.0/24', pos: [1.2, 0.8], size: [6.6, 2.8], parent: 'vpc' },
      { id: 'a1', kind: 'ec2', label: 'Server A1', pos: [3.2, 1.8], parent: 'suba' },
      { id: 'a2', kind: 'ec2', label: 'Server A2', pos: [5.6, 1.8], parent: 'suba' },
      { id: 'subb', kind: 'subnet', label: 'Subnet in AZ b', sublabel: '10.0.2.0/24', pos: [1.2, 4.8], size: [6.6, 2.8], parent: 'vpc' },
      { id: 'b1', kind: 'ec2', label: 'Server B1', pos: [3.2, 5.8], parent: 'subb' },
      { id: 'b1x', kind: 'ec2', label: 'Server B1', sublabel: 'replacement', pos: [3.2, 5.8], parent: 'subb' },
      { id: 'b2', kind: 'ec2', label: 'Server B2', pos: [5.6, 5.8], parent: 'subb' },
      { id: 'alb', kind: 'alb', label: 'Load balancer', sublabel: 'Application', pos: [9, 3.8], parent: 'vpc' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [11.2, 3.8], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'Visitors', sublabel: 'browsers', pos: [15.2, 3.8] },
      { id: 'asg', kind: 'asg', label: 'Auto Scaling group', sublabel: 'web servers', pos: [4.4, 11] },
      { id: 'cw', kind: 'cloudwatch', label: 'CloudWatch alarm', sublabel: 'CPU', pos: [8.8, 11] },
    ],
    edges: [
      { id: 'a1', from: 'user', to: 'a1', via: ['igw', 'alb'] },
      { id: 'a2', from: 'user', to: 'a2', via: ['igw', 'alb'] },
      { id: 'b1', from: 'user', to: 'b1', via: ['igw', 'alb'] },
      { id: 'b1x', from: 'user', to: 'b1x', via: ['igw', 'alb'] },
      { id: 'b2', from: 'user', to: 'b2', via: ['igw', 'alb'] },
      // The alarm telling the group to act.
      { id: 'alarm', from: 'cw', to: 'asg' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Two servers, two worries',
      badge: 'setup',
      text:
        'Here’s the site from the last lesson: a load balancer in front of two servers in two Availability Zones. It works, but two worries are left. ' +
        'When a server breaks, someone has to notice and replace it **by hand**. ' +
        'And traffic changes all day. Two servers might be too few at lunchtime and too many at 3 a.m., when you’re paying for servers nobody uses.',
      callout: { type: 'key-idea', text: 'This lesson is about letting AWS look after the **number** of servers for you.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '2' },
        { id: 'cpu', label: 'Average CPU', value: '40%', tone: 'good' },
      ],
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'b1', kind: 'request', delayMs: 700 },
        { edge: 'a1', kind: 'response', delayMs: 1800 },
        { edge: 'b1', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // auto-scaling-groups, launch-templates, what-is-amazon-ec2-auto-scaling (pricing)
      id: 'asg',
      title: 'An Auto Scaling group',
      badge: 'build',
      text:
        'We put the servers in an **Auto Scaling group**: a collection of EC2 instances that AWS treats as one group. ' +
        'The group needs to know **what** to launch when it adds a server. That comes from a **launch template**, which holds the AMI, the instance type, a key pair, security groups and other settings. ' +
        'So every new server comes out exactly the same.',
      callout: { type: 'key-idea', text: 'Auto Scaling itself is free. You only pay for what it runs, like the EC2 instances and their EBS volumes.' },
      show: ['asg'],
      nodes: { asg: 'highlight', a1: 'highlight', b1: 'highlight' },
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'b1', kind: 'request', delayMs: 700 },
        { edge: 'a1', kind: 'response', delayMs: 1800 },
        { edge: 'b1', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // asg-capacity-limits, what-is-amazon-ec2-auto-scaling (never below/above, balances AZs), attach-load-balancer-asg
      id: 'capacity',
      title: 'Minimum, desired, maximum',
      badge: 'build',
      text:
        'The group has three numbers. **Minimum** (2): it never goes below this. **Maximum** (4): it never goes above this. ' +
        '**Desired** (2 for now): the number it works to keep running. ' +
        'It balances the servers evenly across the Availability Zones you give it. And because we attached the load balancer’s target group, the group **registers** each new server with the load balancer, and deregisters servers it removes.',
      callout: { type: 'watch-out', text: 'Desired capacity always has to sit between the minimum and the maximum.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '2 (desired 2)' },
        { id: 'cpu', label: 'Average CPU', value: '40%', tone: 'good' },
      ],
      nodes: { asg: 'highlight' },
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'b1', kind: 'request', delayMs: 700 },
        { edge: 'a1', kind: 'response', delayMs: 1800 },
        { edge: 'b1', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // ec2-auto-scaling-health-checks, attach-load-balancer-asg
      id: 'server-fails',
      title: 'Break it: a server fails',
      badge: 'break',
      text:
        'Server B1 stops answering. The load balancer’s health checks catch it and stop sending it visitors, just like in the last lesson. ' +
        'But this time the group is watching too. By default it uses the built in **EC2 status checks**. ' +
        'We also turned on **Elastic Load Balancing health checks** for the group, so a server the load balancer marks unhealthy counts as unhealthy to the group as well.',
      metrics: [
        { id: 'servers', label: 'Servers', value: '1 healthy of 2', tone: 'bad' },
        { id: 'cpu', label: 'Average CPU', value: '70%', tone: 'warn' },
      ],
      nodes: { b1: 'failed' },
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'a1', kind: 'request', delayMs: 700 },
        { edge: 'a1', kind: 'response', delayMs: 1800 },
        { edge: 'a1', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // auto-scaling-groups (terminates and replaces), what-is-amazon-ec2-auto-scaling (registers)
      id: 'replaced',
      title: 'Fix it: replaced, by itself',
      badge: 'fix',
      text:
        'The group **terminates** the unhealthy server and **launches a new one** to replace it, from the same launch template. ' +
        'It registers the new server with the load balancer, and once that server passes its health checks, it starts taking visitors. ' +
        'Nobody had to wake up for this.',
      callout: { type: 'key-idea', text: 'The group keeps the number of healthy servers at the desired capacity. A broken one is swapped, not repaired.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '2 (desired 2)', tone: 'good' },
        { id: 'cpu', label: 'Average CPU', value: '40%', tone: 'good' },
      ],
      show: ['b1x'],
      nodes: { b1: 'hidden', b1x: 'highlight', asg: 'highlight' },
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'b1x', kind: 'request', delayMs: 700 },
        { edge: 'a1', kind: 'response', delayMs: 1800 },
        { edge: 'b1x', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // as-scaling-target-tracking (target value, ASGAverageCPUUtilization, CloudWatch alarms)
      id: 'target-tracking',
      title: 'Lunchtime rush: target tracking',
      badge: 'problem',
      text:
        'At lunchtime traffic jumps, and average CPU across the group climbs to **85%**. Pages get slow. ' +
        'We gave the group a **target tracking** policy: keep `ASGAverageCPUUtilization`, the group’s average CPU, at **50%**. ' +
        'Auto Scaling creates and manages the **CloudWatch alarms** behind it. CPU is above the target, so the alarm goes off and tells the group to add servers.',
      callout: { type: 'watch-out', text: 'Don’t edit or delete those CloudWatch alarms yourself. The scaling policy owns them.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '2 (desired 2)' },
        { id: 'cpu', label: 'Average CPU', value: '85%', tone: 'bad' },
      ],
      show: ['cw'],
      nodes: { b1: 'hidden', cw: 'highlight' },
      flows: [
        { edge: 'a1', kind: 'request', count: 3 },
        { edge: 'b1x', kind: 'request', count: 3, delayMs: 300 },
        { edge: 'alarm', kind: 'event', delayMs: 1400 },
      ],
    },
    {
      // as-scaling-target-tracking (scale out), what-is-amazon-ec2-auto-scaling (balances AZs, registers)
      id: 'scale-out',
      title: 'Scale out',
      badge: 'fix',
      text:
        'The group **scales out**: desired capacity goes from 2 to 4. It launches two new servers, one in each Availability Zone to keep things balanced, and registers them with the load balancer. ' +
        'The same traffic is now shared by four servers, and average CPU drops back to around the target.',
      metrics: [
        { id: 'servers', label: 'Servers', value: '4 (desired 4)', tone: 'good' },
        { id: 'cpu', label: 'Average CPU', value: '45%', tone: 'good' },
      ],
      show: ['a2', 'b2'],
      nodes: { b1: 'hidden', a2: 'highlight', b2: 'highlight', asg: 'highlight' },
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'b1x', kind: 'request', delayMs: 400 },
        { edge: 'a2', kind: 'request', delayMs: 800 },
        { edge: 'b2', kind: 'request', delayMs: 1200 },
        { edge: 'a1', kind: 'response', delayMs: 1900 },
        { edge: 'b1x', kind: 'response', delayMs: 2300 },
        { edge: 'a2', kind: 'response', delayMs: 2700 },
        { edge: 'b2', kind: 'response', delayMs: 3100 },
      ],
    },
    {
      // asg-capacity-limits ("cannot increase the group's desired capacity higher than the maximum")
      id: 'break-it',
      title: 'Break it: the ceiling',
      badge: 'break',
      text:
        'That evening your site is on the news, and traffic doubles again. CPU climbs to **90%** across all four servers, and the alarm goes off again. ' +
        'But the group is already at its **maximum** of 4. A scaling policy can’t raise desired capacity above the maximum, so nothing is added. The site stays slow.',
      callout: { type: 'watch-out', text: 'The maximum is a safety limit on cost. Set it too low and it also limits how much traffic you can handle.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '4 (max 4)', tone: 'bad' },
        { id: 'cpu', label: 'Average CPU', value: '90%', tone: 'bad' },
      ],
      nodes: { b1: 'hidden', asg: 'blocked', cw: 'highlight' },
      flows: [
        { edge: 'a1', kind: 'request', count: 2 },
        { edge: 'b1x', kind: 'request', count: 2, delayMs: 200 },
        { edge: 'a2', kind: 'request', count: 2, delayMs: 400 },
        { edge: 'b2', kind: 'request', count: 2, delayMs: 600 },
        { edge: 'alarm', kind: 'blocked', stopAt: 'asg', delayMs: 1200 },
      ],
    },
    {
      // asg-capacity-limits, as-scaling-target-tracking (scale in, more gradually)
      id: 'fix-it',
      title: 'Fix it: room to grow, and to shrink',
      badge: 'fix',
      text:
        'You raise the maximum to **8**, a number you’re happy to pay for on your busiest day. Now the group has room, and it adds servers until CPU is back near 50%. ' +
        'Late at night the rush is over and CPU drops below the target. The group **scales in**, more gradually than it scaled out, terminating the extra servers. ' +
        'It stops at the minimum of 2, so the site is never left with nothing.',
      callout: { type: 'key-idea', text: 'Target tracking works both ways: more servers when busy, fewer when quiet. You pay for what the traffic needs.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '2 (min 2)', tone: 'good' },
        { id: 'cpu', label: 'Average CPU', value: '30%', tone: 'good' },
      ],
      nodes: { b1: 'hidden', a2: 'hidden', b2: 'hidden', asg: 'highlight' },
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'b1x', kind: 'request', delayMs: 700 },
        { edge: 'a1', kind: 'response', delayMs: 1800 },
        { edge: 'b1x', kind: 'response', delayMs: 2500 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'The right number of servers',
      badge: 'recap',
      text:
        'An **Auto Scaling group** launches servers from a **launch template** and keeps the **desired** number running, between the **minimum** and **maximum**. ' +
        'It replaces unhealthy servers and registers new ones with the load balancer. ' +
        'A **target tracking** policy moves the desired number up and down to keep a metric, like average CPU, near your target.',
      callout: { type: 'try-it', text: 'Go back to step 8 and watch the alarm bounce off the group. That’s what a maximum that’s too low looks like.' },
      nodes: { b1: 'hidden', a2: 'hidden', b2: 'hidden' },
      flows: [
        { edge: 'a1', kind: 'request' },
        { edge: 'b1x', kind: 'request', delayMs: 700 },
        { edge: 'a1', kind: 'response', delayMs: 1800 },
        { edge: 'b1x', kind: 'response', delayMs: 2500 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'What is Amazon EC2 Auto Scaling?', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html' },
    { title: 'Auto Scaling groups', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/auto-scaling-groups.html' },
    { title: 'Set scaling limits for your Auto Scaling group', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-capacity-limits.html' },
    { title: 'Auto Scaling launch templates', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/launch-templates.html' },
    { title: 'Health checks for instances in an Auto Scaling group', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-health-checks.html' },
    { title: 'Use Elastic Load Balancing to distribute incoming application traffic', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/attach-load-balancer-asg.html' },
    { title: 'Target tracking scaling policies', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html' },
  ],
};

export default lesson;
