/**
 * Databases lesson 2: RDS read replicas (read-heavy load, asynchronous replication, routing reads,
 * more replicas, replica lag, reading your own writes, promotion).
 *
 * Verified against the Amazon RDS User Guide on 2026-12-07. Each AWS statement below matches the
 * page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Zones, VPC and subnets are left out; the lesson is about where queries go.
 * - Replication is drawn as event dots from the primary to each replica.
 * - The stale read in "break it" follows from replication being asynchronous (the replica can lag
 *   behind, as the ReplicaLag metric shows); the docs don't name this exact scenario.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row at the back with the primary in the middle and a
 * replica on each side; the app in front of the primary, so its three paths fan out like a T.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'databases',
  slug: 'read-replicas',
  order: 2,
  title: 'Read replicas',
  summary: 'Your database is drowning in reads. Add read-only copies to share the load, and learn why a copy that’s a few seconds behind can surprise your users.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What a read replica is, and how it stays up to date',
    'Why your app has to send reads to the replica itself',
    'What replica lag is, and when it matters',
    'How read replicas differ from a Multi-AZ standby',
  ],

  scene: {
    nodes: [
      { id: 'r1', kind: 'rds', label: 'Replica 1', sublabel: 'read-only', pos: [4, 2] },
      { id: 'primary', kind: 'rds', label: 'shop-db', sublabel: 'primary', pos: [8, 2] },
      { id: 'r2', kind: 'rds', label: 'Replica 2', sublabel: 'read-only', pos: [12, 2] },
      { id: 'app', kind: 'ec2', label: 'App server', sublabel: 'EC2', pos: [8, 8] },
    ],
    edges: [
      { id: 'main', from: 'app', to: 'primary' },
      { id: 'read1', from: 'app', to: 'r1' },
      { id: 'read2', from: 'app', to: 'r2' },
      { id: 'repl1', from: 'primary', to: 'r1' },
      { id: 'repl2', from: 'primary', to: 'r2' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Too many readers',
      badge: 'setup',
      text:
        'Your shop is getting popular. Every page view **reads** products, prices and reviews from the database. Far fewer requests **write** anything, like placing an order. ' +
        'All of it goes to one DB instance, and it’s struggling. Pages are getting slow.',
      metrics: [
        { id: 'load', label: 'Primary load', value: 'Overloaded', tone: 'bad' },
        { id: 'fresh', label: 'Reads up to date', value: 'Yes', tone: 'good' },
      ],
      nodes: { primary: 'failed' },
      flows: [
        { edge: 'main', kind: 'request', count: 4 },
        { edge: 'main', kind: 'response', delayMs: 2200, count: 2 },
      ],
    },
    {
      // Concepts.MultiAZ ("doesn't serve read traffic")
      id: 'problem',
      title: 'Why not use the standby?',
      badge: 'problem',
      text:
        'In the last lesson you added a Multi-AZ standby. But a Multi-AZ standby **doesn’t serve read traffic**: it waits to take over, and that’s all. ' +
        'You could move to a bigger DB instance, but one instance can only grow so far. You need more machines that can answer reads.',
      nodes: { primary: 'failed' },
      flows: [{ edge: 'main', kind: 'request', count: 4 }],
    },
    {
      // USER_ReadRepl (read-only copy; asynchronous replication on every change), USER_ReadRepl.Create (backups must be on)
      id: 'replica',
      title: 'A read-only copy',
      badge: 'build',
      text:
        'You create a **read replica**: a **read-only copy** of your DB instance. RDS uses the database engine’s own replication to update it **asynchronously** whenever the primary changes. ' +
        'Asynchronously means the primary doesn’t wait for the replica. It saves a change, then the change is sent on.',
      callout: { type: 'watch-out', text: 'To create a read replica, automated backups must be turned on for the primary (a retention period above 0).' },
      show: ['r1'],
      nodes: { r1: 'highlight', primary: 'failed' },
      flows: [{ edge: 'repl1', kind: 'event', count: 2 }],
    },
    {
      // USER_ReadRepl (reduce load by routing queries to the replica; connect like any DB instance)
      id: 'route',
      title: 'Send reads to the replica',
      badge: 'fix',
      text:
        'A replica only helps if queries reach it. Your app connects to the replica **just as it connects to any DB instance**, using the replica’s own endpoint. ' +
        'So you change the app: **writes** still go to the primary, and **reads** like product pages go to the replica. The primary can breathe again.',
      callout: { type: 'key-idea', text: 'RDS copies the data. Deciding which queries go where is your app’s job.' },
      metrics: [
        { id: 'load', label: 'Primary load', value: 'Busy', tone: 'warn' },
        { id: 'fresh', label: 'Reads up to date', value: 'Yes', tone: 'good' },
      ],
      nodes: { app: 'highlight', r1: 'highlight' },
      flows: [
        { edge: 'main', kind: 'request' },
        { edge: 'repl1', kind: 'event', delayMs: 900 },
        { edge: 'read1', kind: 'request', count: 3 },
        { edge: 'read1', kind: 'response', delayMs: 1600, count: 3 },
      ],
    },
    {
      // CHAP_Limits (15 read replicas per primary), USER_ReadRepl (scale out beyond a single instance; billed as standard DB instances; cross-Region)
      id: 'scale-out',
      title: 'More replicas, more reads',
      badge: 'fix',
      text:
        'Still busy? Add **another replica**. Read replicas let you scale out beyond what a single DB instance can handle, for read-heavy workloads. You can have up to **15** per primary. ' +
        'Each one is billed as a normal DB instance. A replica can even be in a **different Region**, closer to users there.',
      metrics: [
        { id: 'load', label: 'Primary load', value: 'Healthy', tone: 'good' },
        { id: 'fresh', label: 'Reads up to date', value: 'Yes', tone: 'good' },
      ],
      show: ['r2'],
      nodes: { r2: 'highlight' },
      flows: [
        { edge: 'repl1', kind: 'event' },
        { edge: 'repl2', kind: 'event' },
        { edge: 'read1', kind: 'request', count: 2, delayMs: 600 },
        { edge: 'read2', kind: 'request', count: 2, delayMs: 600 },
        { edge: 'read1', kind: 'response', count: 2, delayMs: 2000 },
        { edge: 'read2', kind: 'response', count: 2, delayMs: 2000 },
      ],
    },
    {
      // USER_ReadRepl (asynchronous), USER_ReadRepl.Monitoring (ReplicaLag; 0 means caught up)
      id: 'break-it',
      title: 'Break it: “I changed that!”',
      badge: 'break',
      text:
        'A customer changes their delivery address. The **write** goes to the primary. The next page loads their profile with a **read**, from Replica 1. ' +
        'But replication is asynchronous, and the change hasn’t reached the replica yet. The page shows the **old address**, and the customer thinks it didn’t save. ' +
        'This delay is called **replica lag**.',
      metrics: [
        { id: 'load', label: 'Primary load', value: 'Healthy', tone: 'good' },
        { id: 'fresh', label: 'Reads up to date', value: 'Not always', tone: 'bad' },
      ],
      nodes: { r1: 'failed', app: 'highlight' },
      flows: [
        { edge: 'main', kind: 'request' },
        { edge: 'read1', kind: 'request', delayMs: 900 },
        { edge: 'read1', kind: 'response', delayMs: 2000 },
        { edge: 'repl1', kind: 'event', delayMs: 2600 },
      ],
    },
    {
      // USER_ReadRepl.Monitoring (ReplicaLag in CloudWatch)
      id: 'fix-it',
      title: 'Fix it: read your own writes from the primary',
      badge: 'fix',
      text:
        'Some reads must show the very latest data, like a page right after someone saves a change. Send **those** reads to the **primary**. ' +
        'Everything that can be a few moments old, like product pages and reviews, stays on the replicas. ' +
        'And keep an eye on the **ReplicaLag** metric in Amazon CloudWatch. When it’s **0**, the replica has caught up.',
      metrics: [
        { id: 'load', label: 'Primary load', value: 'Healthy', tone: 'good' },
        { id: 'fresh', label: 'Reads up to date', value: 'Where it matters', tone: 'good' },
      ],
      nodes: { primary: 'highlight' },
      flows: [
        { edge: 'main', kind: 'request' },
        { edge: 'main', kind: 'request', delayMs: 900 },
        { edge: 'main', kind: 'response', delayMs: 2000 },
        { edge: 'read2', kind: 'request', count: 2 },
        { edge: 'read2', kind: 'response', delayMs: 1500, count: 2 },
      ],
    },
    {
      // USER_ReadRepl.Promote (standalone DB instance; replication stops; reboot)
      id: 'promote',
      title: 'Promoting a replica',
      badge: 'build',
      text:
        'You can **promote** a read replica to a **standalone DB instance**. RDS stops replication and reboots it. From then on it’s a database of its own, and no longer a replica. ' +
        'Don’t confuse replicas with Multi-AZ, though. The two do different jobs.',
      callout: { type: 'key-idea', text: 'Multi-AZ standby: synchronous, can’t be read, takes over on failure. Read replica: asynchronous, readable, spreads the load.' },
      nodes: { r2: 'highlight' },
      flows: [{ edge: 'repl2', kind: 'dropped' }],
    },
    {
      // all sources
      id: 'recap',
      title: 'Read replicas, recapped',
      badge: 'recap',
      text:
        'A **read replica** is a read-only copy of your DB instance, updated **asynchronously**. Your app sends **reads** to replicas and **writes** to the primary, and you can add up to 15 replicas. ' +
        'Because replicas can **lag** behind, send reads that must be fresh to the primary. A replica can be **promoted** to a standalone instance.',
      callout: { type: 'try-it', text: 'Go back to step 6 and watch the order of the dots. The read comes back before the change arrives.' },
      flows: [
        { edge: 'main', kind: 'request' },
        { edge: 'repl1', kind: 'event', delayMs: 700 },
        { edge: 'repl2', kind: 'event', delayMs: 700 },
        { edge: 'read1', kind: 'request', delayMs: 300 },
        { edge: 'read2', kind: 'request', delayMs: 300 },
        { edge: 'read1', kind: 'response', delayMs: 1700 },
        { edge: 'read2', kind: 'response', delayMs: 1700 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'Working with DB instance read replicas', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html' },
    { title: 'Creating a read replica', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.Create.html' },
    { title: 'Monitoring read replication', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.Monitoring.html' },
    { title: 'Promoting a read replica to be a standalone DB instance', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.Promote.html' },
    { title: 'Configuring and managing a Multi-AZ deployment for Amazon RDS', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html' },
    { title: 'Quotas and constraints for Amazon RDS', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Limits.html' },
  ],
};

export default lesson;
