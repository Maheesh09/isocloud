/**
 * Compute lesson 4: Spot Instances (On-Demand vs Spot, the Spot price, interruptions and the
 * two-minute interruption notice, which workloads fit, an On-Demand base plus Spot in an Auto Scaling
 * group, instance type flexibility, the price-capacity-optimized strategy, Capacity Rebalancing).
 *
 * Verified against the Amazon EC2 User Guide, the Amazon EC2 Auto Scaling User Guide and the
 * Amazon EC2 Auto Scaling API Reference on 2026-12-20. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Deliberately NOT claimed (the docs don't say it clearly, or pages disagree):
 * - A discount percentage. The docs only say "steep discounts".
 * - The default Spot allocation strategy. The console page says price-capacity-optimized is
 *   selected by default; the API reference says lowest-price is the default. The lesson only says
 *   AWS recommends price-capacity-optimized.
 * - Which Availability Zone the On-Demand base lands in.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Each server's purchase option is shown in its sublabel. Switching a server from On-Demand to
 *   Spot is drawn by swapping it for a new node in the same spot, and a replacement for an
 *   interrupted server simply appears in the interrupted server's spot.
 * - The picture puts one On-Demand server in each Availability Zone. The lesson doesn't claim
 *   where the group places them.
 * - The interruption notice, the EventBridge event and the rebalance recommendation are not drawn;
 *   the text describes them. Capacity Rebalancing's launch-before-terminate is not drawn either.
 * - The database the stateless servers rely on is mentioned but not drawn.
 * - “Three of four servers interrupted at once”, and the same wave taking both Spot servers in
 *   step 7, are a story, not a measured rate.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): the Auto Scaling lesson's layout (two servers per
 * subnet, load balancer and internet gateway on the middle row), with the group in front.
 */
import type { Lesson } from '../../../engine/types.ts';

/** All visitor paths, for steps that keep the four servers busy. */
const odFlows = [
  { edge: 'od-a1', kind: 'request' as const },
  { edge: 'od-b1', kind: 'request' as const, delayMs: 400 },
  { edge: 'od-a2', kind: 'request' as const, delayMs: 800 },
  { edge: 'od-b2', kind: 'request' as const, delayMs: 1200 },
  { edge: 'od-a1', kind: 'response' as const, delayMs: 1900 },
  { edge: 'od-b1', kind: 'response' as const, delayMs: 2300 },
];

const spotFlows = [
  { edge: 'sp-a1', kind: 'request' as const },
  { edge: 'sp-b1', kind: 'request' as const, delayMs: 400 },
  { edge: 'sp-a2', kind: 'request' as const, delayMs: 800 },
  { edge: 'sp-b2', kind: 'request' as const, delayMs: 1200 },
  { edge: 'sp-a1', kind: 'response' as const, delayMs: 1900 },
  { edge: 'sp-b1', kind: 'response' as const, delayMs: 2300 },
];

const mixedFlows = [
  { edge: 'od-a1', kind: 'request' as const },
  { edge: 'od-b1', kind: 'request' as const, delayMs: 400 },
  { edge: 'sp-a2', kind: 'request' as const, delayMs: 800 },
  { edge: 'sp-b2', kind: 'request' as const, delayMs: 1200 },
  { edge: 'od-a1', kind: 'response' as const, delayMs: 1900 },
  { edge: 'sp-b2', kind: 'response' as const, delayMs: 2300 },
];

/** From step 7 on: one On-Demand and one Spot server per subnet. */
const mixedHidden = { 'od-a2': 'hidden', 'od-b2': 'hidden', 'sp-a1': 'hidden', 'sp-b1': 'hidden' } as const;

const lesson: Lesson = {
  module: 'compute',
  slug: 'spot-instances',
  order: 4,
  title: 'Spot Instances: cheap, but they can be taken back',
  summary: 'Spot Instances cost much less than On-Demand, but AWS can take them back with two minutes’ warning. See what breaks, and how to mix the two safely.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'How On-Demand and Spot Instances differ',
    'What the two-minute interruption notice is, and where to find it',
    'Which kinds of work suit Spot, and which don’t',
    'How to mix On-Demand and Spot in an Auto Scaling group',
    'How more instance types, the right allocation strategy and Capacity Rebalancing lower the risk',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [12.6, 8.4] },
      { id: 'suba', kind: 'subnet', label: 'Subnet in AZ a', sublabel: '10.0.1.0/24', pos: [1.2, 0.8], size: [6.6, 2.8], parent: 'vpc' },
      { id: 'od-a1', kind: 'ec2', label: 'Server A1', sublabel: 'On-Demand', pos: [3.2, 1.8], parent: 'suba' },
      { id: 'sp-a1', kind: 'ec2', label: 'Server A1', sublabel: 'Spot', pos: [3.2, 1.8], parent: 'suba' },
      { id: 'od-a2', kind: 'ec2', label: 'Server A2', sublabel: 'On-Demand', pos: [5.6, 1.8], parent: 'suba' },
      { id: 'sp-a2', kind: 'ec2', label: 'Server A2', sublabel: 'Spot', pos: [5.6, 1.8], parent: 'suba' },
      { id: 'subb', kind: 'subnet', label: 'Subnet in AZ b', sublabel: '10.0.2.0/24', pos: [1.2, 4.8], size: [6.6, 2.8], parent: 'vpc' },
      { id: 'od-b1', kind: 'ec2', label: 'Server B1', sublabel: 'On-Demand', pos: [3.2, 5.8], parent: 'subb' },
      { id: 'sp-b1', kind: 'ec2', label: 'Server B1', sublabel: 'Spot', pos: [3.2, 5.8], parent: 'subb' },
      { id: 'od-b2', kind: 'ec2', label: 'Server B2', sublabel: 'On-Demand', pos: [5.6, 5.8], parent: 'subb' },
      { id: 'sp-b2', kind: 'ec2', label: 'Server B2', sublabel: 'Spot', pos: [5.6, 5.8], parent: 'subb' },
      { id: 'alb', kind: 'alb', label: 'Load balancer', sublabel: 'Application', pos: [9, 3.8], parent: 'vpc' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [11.2, 3.8], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'Visitors', sublabel: 'browsers', pos: [15.2, 3.8] },
      { id: 'asg', kind: 'asg', label: 'Auto Scaling group', sublabel: 'web servers', pos: [4.4, 11] },
    ],
    edges: [
      { id: 'od-a1', from: 'user', to: 'od-a1', via: ['igw', 'alb'] },
      { id: 'od-a2', from: 'user', to: 'od-a2', via: ['igw', 'alb'] },
      { id: 'od-b1', from: 'user', to: 'od-b1', via: ['igw', 'alb'] },
      { id: 'od-b2', from: 'user', to: 'od-b2', via: ['igw', 'alb'] },
      { id: 'sp-a1', from: 'user', to: 'sp-a1', via: ['igw', 'alb'] },
      { id: 'sp-a2', from: 'user', to: 'sp-a2', via: ['igw', 'alb'] },
      { id: 'sp-b1', from: 'user', to: 'sp-b1', via: ['igw', 'alb'] },
      { id: 'sp-b2', from: 'user', to: 'sp-b2', via: ['igw', 'alb'] },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Four servers, one big bill',
      badge: 'setup',
      text:
        'Here’s the site from the Auto Scaling lesson: an **Auto Scaling group** keeps four web servers running on a busy day, behind a load balancer, in two Availability Zones. It works well. ' +
        'But every server is an On-Demand Instance, and the bill is bigger than you’d like. ' +
        'In this lesson you cut that bill with Spot Instances, find the catch, and set the group up so the catch doesn’t take your site down.',
      metrics: [
        { id: 'servers', label: 'Servers', value: '4 On-Demand' },
        { id: 'cost', label: 'Cost', value: 'Full On-Demand price', tone: 'warn' },
      ],
      flows: odFlows,
    },
    {
      // ec2-on-demand-instances
      id: 'on-demand',
      title: 'On-Demand: you’re in charge',
      badge: 'build',
      text:
        'With **On-Demand Instances** you pay for compute by the second, with a 60-second minimum, and there’s no long-term commitment. ' +
        'You have full control: you decide when an instance launches, stops and terminates. ' +
        'AWS recommends On-Demand for short-term, irregular workloads that **can’t be interrupted**.',
      callout: { type: 'key-idea', text: 'Remember that word, **interrupted**. It’s the big difference between On-Demand and Spot.' },
      nodes: { 'od-a1': 'highlight', 'od-a2': 'highlight', 'od-b1': 'highlight', 'od-b2': 'highlight' },
      flows: odFlows,
    },
    {
      // using-spot-instances (spare capacity, Spot price, interruption, good fits), spot-best-practices (good fits)
      id: 'spot',
      title: 'Spot: spare capacity, lower price',
      badge: 'build',
      text:
        'A **Spot Instance** uses **spare EC2 capacity**, at a steep discount compared with On-Demand. Its hourly price, the **Spot price**, is set by Amazon EC2 and adjusted gradually based on long-term supply and demand. ' +
        'The catch: when Amazon EC2 **needs the capacity back**, it can stop, terminate or hibernate your Spot Instance. ' +
        'So Spot suits work that can be flexible about when it runs, and can be interrupted.',
      callout: { type: 'key-idea', text: 'AWS names batch jobs, data analysis, CI/CD, rendering and **stateless web servers** as good fits for Spot.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '4 On-Demand' },
        { id: 'cost', label: 'Cost', value: 'Full On-Demand price', tone: 'warn' },
      ],
      flows: odFlows,
    },
    {
      // spot-best-practices (suitable and unsuitable workloads)
      id: 'all-spot',
      title: 'All in on Spot',
      badge: 'build',
      text:
        'Your web servers keep nothing of their own: orders and sessions live in a database elsewhere. They’re **stateless**, so they look like a good fit. ' +
        'You set the group’s **On-Demand percentage above base** to `0` (it defaults to `100`, which means On-Demand only), so it launches **only Spot Instances**, all of one instance type. ' +
        'The four servers are swapped for Spot ones, and the bill drops a lot.',
      callout: {
        type: 'watch-out',
        text: 'Spot isn’t for work that’s stateful, inflexible or can’t tolerate faults. AWS also advises against it for work that can’t cope with short periods when not all of its capacity is there.',
      },
      metrics: [
        { id: 'servers', label: 'Servers', value: '4 Spot' },
        { id: 'cost', label: 'Cost', value: 'Much lower', tone: 'good' },
      ],
      show: ['sp-a1', 'sp-a2', 'sp-b1', 'sp-b2'],
      nodes: {
        'od-a1': 'hidden', 'od-a2': 'hidden', 'od-b1': 'hidden', 'od-b2': 'hidden',
        'sp-a1': 'highlight', 'sp-a2': 'highlight', 'sp-b1': 'highlight', 'sp-b2': 'highlight',
      },
      flows: spotFlows,
    },
    {
      // spot-instance-termination-notices (two minutes, EventBridge, instance-action, every 5 seconds), prepare-for-interruptions (store data elsewhere)
      id: 'notice',
      title: 'Two minutes’ warning',
      badge: 'build',
      text:
        'Before Amazon EC2 stops or terminates a Spot Instance, it sends a **Spot Instance interruption notice**: a **two-minute warning**. ' +
        'It arrives as an event in **EventBridge**, AWS’s event service, and as `spot/instance-action` in the instance’s **metadata**, the information a server can read about itself. AWS suggests checking every 5 seconds. ' +
        'Say Server A2 gets one. It uses those two minutes to wrap up. Better still, save important work regularly somewhere that outlives the instance, like Amazon S3 or DynamoDB.',
      callout: {
        type: 'watch-out',
        text: 'Notices are sent on a **best effort** basis, and an instance can be interrupted before any warning arrives. You also can’t turn on termination protection for a Spot Instance.',
      },
      nodes: { 'od-a1': 'hidden', 'od-a2': 'hidden', 'od-b1': 'hidden', 'od-b2': 'hidden', 'sp-a2': 'highlight' },
      flows: spotFlows,
    },
    {
      // how-spot-instances-work (demand rises or supply decreases), ec2-auto-scaling-health-checks (replacement after a Spot interruption), using-spot-instances (runs whenever capacity is available)
      id: 'break-it',
      title: 'Break it: three taken back at once',
      badge: 'break',
      text:
        'One afternoon, demand for Spot Instances rises and Amazon EC2 needs capacity back. Three of your four servers get their two-minute warning, then they’re gone. ' +
        'The group notices and tries to launch replacements, but a Spot Instance only runs when spare capacity is available. ' +
        'Meanwhile one server takes every visitor, and pages start to fail.',
      metrics: [
        { id: 'servers', label: 'Servers', value: '1 of 4', tone: 'bad' },
        { id: 'site', label: 'Site', value: 'Slow and failing', tone: 'bad' },
      ],
      nodes: {
        'od-a1': 'hidden', 'od-a2': 'hidden', 'od-b1': 'hidden', 'od-b2': 'hidden',
        'sp-a1': 'failed', 'sp-a2': 'failed', 'sp-b2': 'failed', 'sp-b1': 'highlight', asg: 'highlight',
      },
      flows: [
        { edge: 'sp-b1', kind: 'request', count: 3 },
        { edge: 'sp-b1', kind: 'blocked', stopAt: 'sp-b1', count: 2, delayMs: 700 },
      ],
    },
    {
      // API_InstancesDistribution (base launched first; percentage above base; default 100), create-mixed-instances-group-manual-instance-type-selection, ec2-auto-scaling-mixed-instances-groups, ec2-auto-scaling-health-checks
      id: 'on-demand-base',
      title: 'Fix it: an On-Demand base',
      badge: 'fix',
      text:
        'You set the group’s **On-Demand base capacity** to `2`. Those two servers are On-Demand, and they’re launched first. The percentage above base stays at `0`, so everything beyond the base is Spot. ' +
        'Now the same wave takes back both Spot servers, and the two On-Demand servers carry on. The site is slower, but it stays up. ' +
        'The group tries to replace the Spot servers, but with only one instance type, it may have to wait for spare capacity.',
      callout: { type: 'key-idea', text: 'Run the capacity you can’t do without on On-Demand, and the extra on Spot.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '2 On-Demand + 0 Spot', tone: 'warn' },
        { id: 'site', label: 'Site', value: 'Up', tone: 'good' },
      ],
      nodes: { ...mixedHidden, 'od-a1': 'highlight', 'od-b1': 'highlight', 'sp-a2': 'failed', 'sp-b2': 'failed' },
      flows: [
        { edge: 'od-a1', kind: 'request', count: 2 },
        { edge: 'od-b1', kind: 'request', count: 2, delayMs: 400 },
        { edge: 'od-a1', kind: 'response', delayMs: 1900 },
        { edge: 'od-b1', kind: 'response', delayMs: 2300 },
      ],
    },
    {
      // spot-best-practices (at least 10 instance types; all AZs), allocation-strategies (price-capacity-optimized recommended; lowest-price highest risk)
      id: 'spread-out',
      title: 'Fix it: don’t rely on one kind',
      badge: 'fix',
      text:
        'Next, the Spot side. Give the group **many instance types** your app can run on, not just one. AWS’s rule of thumb is at least 10, and to use all the Availability Zones in your VPC. ' +
        'Then choose the `price-capacity-optimized` **allocation strategy**, which AWS recommends. It looks at both price and spare capacity, and picks the Spot capacity least likely to be interrupted that also has the lowest possible price. ' +
        'Now the group finds Spot capacity again and both Spot servers are back.',
      callout: { type: 'watch-out', text: 'The `lowest-price` strategy looks only at price, so it has the highest risk of interruption.' },
      metrics: [
        { id: 'servers', label: 'Servers', value: '2 On-Demand + 2 Spot', tone: 'good' },
        { id: 'site', label: 'Site', value: 'Up', tone: 'good' },
      ],
      nodes: { ...mixedHidden, asg: 'highlight', 'sp-a2': 'highlight', 'sp-b2': 'highlight' },
      flows: mixedFlows,
    },
    {
      // ec2-auto-scaling-capacity-rebalancing, prepare-for-interruptions (rebalance recommendation before the notice)
      id: 'rebalance',
      title: 'Capacity Rebalancing',
      badge: 'build',
      text:
        'One more setting: **Capacity Rebalancing**. Amazon EC2 sends a **rebalance recommendation** when a Spot Instance is at elevated risk of interruption. It can come before the two-minute notice, though sometimes they arrive together. ' +
        'With Capacity Rebalancing on, the group launches a new Spot Instance first, if it can find one at the same or lower risk, waits until it passes its health check, and only then terminates the old one.',
      callout: {
        type: 'key-idea',
        text: 'Turning it on doesn’t make interruptions more likely. For a short time the group can go above its maximum, by up to 10% of desired capacity.',
      },
      nodes: { ...mixedHidden, asg: 'highlight', 'sp-b2': 'highlight' },
      flows: mixedFlows,
    },
    {
      // all sources
      id: 'recap',
      title: 'Cheap and safe',
      badge: 'recap',
      text:
        '**On-Demand** costs more and runs until you stop it. **Spot** uses spare capacity at a steep discount, but Amazon EC2 can take it back with a **two-minute warning**, or occasionally none. ' +
        'Use Spot for work that can be interrupted. In an Auto Scaling group, keep an **On-Demand base** for what you can’t lose, spread Spot across **many instance types** and Availability Zones, use `price-capacity-optimized`, and turn on **Capacity Rebalancing**.',
      callout: { type: 'try-it', text: 'Go back to step 6, then jump to step 7. Same kind of interruption, but this time the site stays up.' },
      nodes: mixedHidden,
      flows: mixedFlows,
    },
  ],

  // All read and checked on 2026-12-20.
  sources: [
    { title: 'Purchasing On-Demand Instances for Amazon EC2', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-on-demand-instances.html' },
    { title: 'Spot Instances', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html' },
    { title: 'How Spot Instances work', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-spot-instances-work.html' },
    { title: 'Spot Instance interruption notices', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html' },
    { title: 'Prepare for Spot Instance interruptions', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/prepare-for-interruptions.html' },
    { title: 'Best practices for Amazon EC2 Spot', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-best-practices.html' },
    { title: 'Auto Scaling groups with multiple instance types and purchase options', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-mixed-instances-groups.html' },
    { title: 'Create a mixed instances group by manually choosing instance types', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/create-mixed-instances-group-manual-instance-type-selection.html' },
    { title: 'InstancesDistribution', url: 'https://docs.aws.amazon.com/autoscaling/ec2/APIReference/API_InstancesDistribution.html' },
    { title: 'Allocation strategies for multiple instance types', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/allocation-strategies.html' },
    { title: 'Capacity Rebalancing in Auto Scaling to replace at-risk Spot Instances', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-capacity-rebalancing.html' },
    { title: 'Health checks for instances in an Auto Scaling group', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-health-checks.html' },
  ],
};

export default lesson;
