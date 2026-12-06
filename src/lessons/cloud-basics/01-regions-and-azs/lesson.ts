/**
 * Cloud basics lesson 1: Regions and Availability Zones.
 *
 * Verified on 2026-12-06 against the EC2 User Guide (Regions and Zones), the AWS Regions and
 * Availability Zones reference, and the AWS Fault Isolation Boundaries whitepaper. Each AWS statement
 * below matches the page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Visitors' requests go straight to a server. A real setup would put a load balancer in front
 *   (Compute lesson 2); the text says so.
 * - The second Region is drawn empty on purpose: nothing is copied there unless you do it.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one Region plate with three AZ plates in a row along gx,
 * the visitor in front, and a second, empty Region to the right.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'cloud-basics',
  slug: 'regions-and-azs',
  order: 1,
  title: 'Regions and Availability Zones',
  summary: 'Find out where your servers really live, and why spreading them across zones keeps your app running.',
  minutes: 8,
  level: 'beginner',
  outcomes: [
    'What an AWS Region is',
    'What an Availability Zone is, and how zones are kept apart',
    'Why one zone is a single point of failure',
    'The difference between an AZ name and an AZ ID',
    'Why nothing is copied to another Region on its own',
  ],

  scene: {
    nodes: [
      { id: 'region', kind: 'region', label: 'Region', sublabel: 'eu-west-1 (Ireland)', pos: [0, 0], size: [15.4, 6] },
      { id: 'aza', kind: 'az', label: 'AZ a', pos: [1.2, 1], size: [4, 3.8], parent: 'region' },
      { id: 'azb', kind: 'az', label: 'AZ b', pos: [5.8, 1], size: [4, 3.8], parent: 'region' },
      { id: 'azc', kind: 'az', label: 'AZ c', pos: [10.4, 1], size: [4, 3.8], parent: 'region' },
      { id: 'web1', kind: 'ec2', label: 'Server 1', sublabel: 'in AZ a', pos: [3.3, 2.4], parent: 'aza' },
      { id: 'web2', kind: 'ec2', label: 'Server 2', sublabel: 'in AZ b', pos: [7.9, 2.4], parent: 'azb' },
      { id: 'user', kind: 'user', label: 'Visitors', sublabel: 'browsers', pos: [10.4, 8.6] },
      { id: 'region2', kind: 'region', label: 'Another Region', sublabel: 'us-east-1', pos: [18.4, 0], size: [6, 6] },
    ],
    edges: [
      { id: 'w1', from: 'user', to: 'web1' },
      { id: 'w2', from: 'user', to: 'web2' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Where is “the cloud”?',
      badge: 'setup',
      text:
        'Your app runs on a server in AWS. But “the cloud” isn’t floating in the sky. Your server runs on real hardware, in real buildings, somewhere on Earth. ' +
        'Where exactly it runs decides what happens when something goes wrong. This lesson shows you how AWS organises those places.',
      callout: { type: 'key-idea', text: 'Two words to learn here: **Region** and **Availability Zone**.' },
      metrics: [
        { id: 'site', label: 'App up', value: 'Yes', tone: 'good' },
        { id: 'zones', label: 'Zones in use', value: '1' },
      ],
      flows: [
        { edge: 'w1', kind: 'request' },
        { edge: 'w1', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // using-regions-availability-zones
      id: 'region',
      title: 'A Region: a place on the map',
      badge: 'build',
      text:
        'AWS splits the world into **Regions**: separate geographic areas, like Ireland (`eu-west-1`) or North Virginia (`us-east-1`). ' +
        'You choose the Region when you create something, and that’s where it lives. ' +
        'Each Region is designed to be **isolated** from the others. When you look at your resources, you only see the ones in the Region you picked.',
      nodes: { region: 'highlight' },
      flows: [
        { edge: 'w1', kind: 'request' },
        { edge: 'w1', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // aws-availability-zones, fault-isolation-boundaries/availability-zones
      id: 'zones',
      title: 'Availability Zones: separate buildings',
      badge: 'build',
      text:
        'Each Region has **at least three Availability Zones** (AZs). An AZ is one or more data centers with their own power, networking and connections, with backups for each. ' +
        'The zones in a Region are kept a meaningful distance apart, up to about 100 km (60 miles), so one problem doesn’t hit them all. ' +
        'They’re linked by fast, low-latency networking, so they can still work together.',
      callout: { type: 'key-idea', text: 'Region = an area of the world. Availability Zone = an isolated location inside that Region.' },
      nodes: { aza: 'highlight', azb: 'highlight', azc: 'highlight' },
    },
    {
      // using-regions-availability-zones
      id: 'one-zone',
      title: 'Everything in one zone',
      badge: 'problem',
      text:
        'When you launched your server, you picked a subnet, and that subnet sits in one zone: **AZ a**. ' +
        'Your whole app is in that one place. It works fine, as long as AZ a is fine.',
      callout: { type: 'watch-out', text: 'One server in one zone is a single point of failure. Can you guess what step 5 does?' },
      nodes: { web1: 'highlight', aza: 'highlight' },
      flows: [
        { edge: 'w1', kind: 'request' },
        { edge: 'w1', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // using-regions-availability-zones ("none of your instances would be available")
      id: 'break-it',
      title: 'Break it: a zone goes down',
      badge: 'break',
      text:
        'A power problem hits AZ a. Your server stops, and so does your app. Nobody can reach it. ' +
        'AWS puts it plainly: if you host all of your instances in a single location that’s hit by a failure, **none** of your instances will be available.',
      metrics: [
        { id: 'site', label: 'App up', value: 'No', tone: 'bad' },
        { id: 'zones', label: 'Zones in use', value: '1' },
      ],
      nodes: { web1: 'failed' },
      flows: [{ edge: 'w1', kind: 'dropped', stopAt: 'web1', count: 2 }],
    },
    {
      // using-regions-availability-zones ("protect your applications from the failure of a single location")
      id: 'fix-it',
      title: 'Fix it: use two zones',
      badge: 'fix',
      text:
        'So we run a second server in **AZ b**. Now when AZ a has a problem, the server in AZ b keeps answering. ' +
        'Launching instances in more than one Availability Zone protects your app from the failure of a single location in the Region.',
      callout: { type: 'try-it', text: 'In a real app, a load balancer sends visitors to whichever servers are healthy. The Compute module’s load balancer lesson shows how.' },
      metrics: [
        { id: 'site', label: 'App up', value: 'Yes', tone: 'good' },
        { id: 'zones', label: 'Zones in use', value: '2', tone: 'good' },
      ],
      show: ['web2'],
      nodes: { web1: 'failed', web2: 'highlight' },
      flows: [
        { edge: 'w1', kind: 'dropped', stopAt: 'web1' },
        { edge: 'w2', kind: 'request', delayMs: 300 },
        { edge: 'w2', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // aws-availability-zones (AZ IDs, name mapping)
      id: 'names-and-ids',
      title: 'AZ names and AZ IDs',
      badge: 'build',
      text:
        'Zones have a **name**, like `eu-west-1a`, and an **AZ ID**, like `euw1-az1`. The AZ ID always means the same physical location, in every AWS account. ' +
        'The name might not. In AWS’s oldest Regions, for accounts created before November 2025, AWS maps names to zones separately for each account. So your `us-east-1a` might be a different place from someone else’s.',
      callout: { type: 'watch-out', text: 'Sharing resources with another account and need to be in the same zone? Compare **AZ IDs**, not names.' },
      metrics: [
        { id: 'site', label: 'App up', value: 'Yes', tone: 'good' },
        { id: 'zones', label: 'Zones in use', value: '2', tone: 'good' },
      ],
      nodes: { aza: 'highlight', azb: 'highlight', azc: 'highlight' },
      flows: [
        { edge: 'w1', kind: 'request' },
        { edge: 'w2', kind: 'request', delayMs: 600 },
        { edge: 'w1', kind: 'response', delayMs: 1600 },
        { edge: 'w2', kind: 'response', delayMs: 2200 },
      ],
    },
    {
      // using-regions-availability-zones ("we don't automatically replicate resources across Regions")
      id: 'other-regions',
      title: 'Other Regions don’t get a copy',
      badge: 'problem',
      text:
        'Here’s another Region, `us-east-1`. Is a copy of your app waiting there in case all of Ireland has a problem? **No.** ' +
        'AWS doesn’t automatically copy your resources from one Region to another. That other Region is empty until you build something there yourself.',
      callout: { type: 'key-idea', text: 'Zones protect you inside one Region. Running in a second Region is a separate choice, and separate work.' },
      show: ['region2'],
      nodes: { region2: 'highlight' },
      flows: [
        { edge: 'w1', kind: 'request' },
        { edge: 'w2', kind: 'request', delayMs: 600 },
        { edge: 'w1', kind: 'response', delayMs: 1600 },
        { edge: 'w2', kind: 'response', delayMs: 2200 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Regions and zones, recapped',
      badge: 'recap',
      text:
        'A **Region** is a separate area of the world, isolated from the other Regions, and nothing is copied between them unless you do it. ' +
        'Each Region has at least three **Availability Zones**: isolated groups of data centers, kept apart but linked by fast networking. ' +
        'Put your servers in **more than one zone**, and one zone failing won’t take your app down.',
      callout: { type: 'try-it', text: 'Go back to step 5, then press Next. Watch what a second zone changes.' },
      flows: [
        { edge: 'w1', kind: 'request' },
        { edge: 'w2', kind: 'request', delayMs: 600 },
        { edge: 'w1', kind: 'response', delayMs: 1600 },
        { edge: 'w2', kind: 'response', delayMs: 2200 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'Regions and Zones (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html' },
    { title: 'AWS Regions', url: 'https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html' },
    { title: 'AWS Availability Zones', url: 'https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html' },
    { title: 'Availability Zones (AWS Fault Isolation Boundaries)', url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/availability-zones.html' },
  ],
};

export default lesson;
