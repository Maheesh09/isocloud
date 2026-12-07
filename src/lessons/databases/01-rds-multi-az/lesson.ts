/**
 * Databases lesson 1: Amazon RDS and Multi-AZ (managed databases, DB subnet groups, endpoints,
 * automated backups, a zone failure, a synchronous standby, failover).
 *
 * Verified against the Amazon RDS User Guide on 2026-12-07. Each AWS statement below matches the
 * page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The app server sits on the Region plate between the zones; its VPC and subnets are left out.
 * - The DB instances sit straight on their zones; the DB subnet group's subnets are left out.
 * - After failover the app's queries are drawn on a new path to the standby. In AWS the app keeps
 *   using the same endpoint, whose DNS record now points at the standby.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): a Region plate with two zone plates. The primary sits
 * in zone A, the standby (shown in step 6) in zone B, both at the back; the app sits in front,
 * between the zones, so each of its paths runs straight up into one zone.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'databases',
  slug: 'rds-multi-az',
  order: 1,
  title: 'RDS and Multi-AZ',
  summary: 'Run a database without running a database server. Then see what happens when its zone fails, and how a standby in another zone keeps your app going.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What Amazon RDS looks after, and what’s still yours',
    'How apps connect to a DB instance',
    'What automated backups and point-in-time restore give you',
    'How a Multi-AZ standby and failover keep a database available',
  ],

  scene: {
    nodes: [
      { id: 'region', kind: 'region', label: 'us-east-1', sublabel: 'Region', pos: [0, 0], size: [16.4, 10] },
      { id: 'aza', kind: 'az', label: 'us-east-1a', sublabel: 'Availability Zone', pos: [1.4, 1], size: [5.8, 5.4], parent: 'region' },
      { id: 'azb', kind: 'az', label: 'us-east-1b', sublabel: 'Availability Zone', pos: [9.2, 1], size: [5.8, 5.4], parent: 'region' },
      { id: 'primary', kind: 'rds', label: 'shop-db', sublabel: 'primary', pos: [3.8, 2.1], parent: 'aza' },
      { id: 'standby', kind: 'rds', label: 'shop-db', sublabel: 'standby', pos: [11.6, 2.1], parent: 'azb' },
      { id: 'app', kind: 'ec2', label: 'App server', sublabel: 'EC2', pos: [8.2, 8.4], parent: 'region' },
    ],
    edges: [
      { id: 'query', from: 'app', to: 'primary' },
      { id: 'sync', from: 'primary', to: 'standby' },
      { id: 'query2', from: 'app', to: 'standby' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'An app that needs a database',
      badge: 'setup',
      text:
        'Your shop’s app keeps orders and customers in a relational database. You could install one on an EC2 instance yourself. ' +
        'Then you’d also be the one who patches it, backs it up, and fixes it at 3 a.m. when the server fails.',
      callout: { type: 'key-idea', text: 'The database itself is the valuable part. Looking after the server under it is the chore.' },
      metrics: [
        { id: 'db', label: 'Database', value: 'Not set up' },
        { id: 'backups', label: 'Backups', value: 'None' },
      ],
      nodes: { app: 'highlight' },
    },
    {
      // Welcome (managed; backups, patching, failure detection, recovery; you do query tuning; engines)
      id: 'rds',
      title: 'Amazon RDS runs it for you',
      badge: 'build',
      text:
        '**Amazon RDS** is a managed relational database service. You pick an engine (MySQL, PostgreSQL, MariaDB, Oracle Database, Microsoft SQL Server or IBM Db2) and RDS creates a **DB instance**. ' +
        'RDS manages **backups**, **software patching**, **failure detection** and **recovery**. You still design your tables and **tune your queries**.',
      metrics: [
        { id: 'db', label: 'Database', value: 'Running', tone: 'good' },
        { id: 'backups', label: 'Backups', value: 'None' },
      ],
      show: ['primary'],
      nodes: { primary: 'highlight' },
    },
    {
      // USER_VPC.WorkingWithRDSInstanceinaVPC (DB subnet group; two AZs; instance uses the AZ of its subnet), Overview.DBInstance (DNS endpoint)
      id: 'connect',
      title: 'Where it lives, how you reach it',
      badge: 'build',
      text:
        'The DB instance lives in your VPC. You give RDS a **DB subnet group**: subnets (usually private) in at least **two Availability Zones**. The instance runs in the zone of the subnet it uses, here `us-east-1a`. ' +
        'RDS gives the instance a **DNS endpoint**, a name like `shop-db.abc123.us-east-1.rds.amazonaws.com`. Your app connects to that name.',
      callout: { type: 'watch-out', text: 'Always connect using the endpoint name, never an IP address. The IP address behind it can change.' },
      nodes: { app: 'highlight', primary: 'highlight', aza: 'highlight' },
      flows: [
        { edge: 'query', kind: 'request' },
        { edge: 'query', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // USER_WorkingWithAutomatedBackups (volume snapshot; transaction logs every five minutes), BackupRetention (0 to 35; console default 7), USER_PIT (new DB instance)
      id: 'backups',
      title: 'Automated backups',
      badge: 'build',
      text:
        'With **automated backups**, RDS takes a snapshot of the instance’s storage and uploads its **transaction logs** to Amazon S3 every five minutes. ' +
        'So you can restore to **any point in time** within your **backup retention period**, which you can set from 0 to 35 days (the console’s default is seven). ' +
        'A restore creates a **new** DB instance and leaves the old one alone.',
      callout: { type: 'watch-out', text: 'Setting the retention period to 0 turns automated backups off.' },
      metrics: [
        { id: 'db', label: 'Database', value: 'Running', tone: 'good' },
        { id: 'backups', label: 'Backups', value: '7 days, automatic', tone: 'good' },
      ],
      nodes: { primary: 'highlight' },
      flows: [
        { edge: 'query', kind: 'request' },
        { edge: 'query', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // USER_VPC.WorkingWithRDSInstanceinaVPC (instance uses the AZ of its subnet), USER_PIT (restore is a new instance)
      id: 'break-it',
      title: 'Break it: the zone goes down',
      badge: 'break',
      text:
        'A problem hits `us-east-1a`. Your only DB instance is there, so the app’s queries fail and customers can’t place orders. ' +
        'Your backups are safe, but a restore builds a **new** DB instance. Until that’s ready, or the zone recovers, your shop is down.',
      metrics: [
        { id: 'db', label: 'Database', value: 'Unreachable', tone: 'bad' },
        { id: 'backups', label: 'Backups', value: '7 days, automatic', tone: 'good' },
      ],
      nodes: { aza: 'failed', primary: 'failed', app: 'highlight' },
      flows: [{ edge: 'query', kind: 'blocked', stopAt: 'primary', count: 2 }],
    },
    {
      // Concepts.MultiAZSingleStandby (synchronous standby replica in a different AZ; protects against instance failure and AZ disruption)
      id: 'multi-az',
      title: 'Fix it: a standby in another zone',
      badge: 'fix',
      text:
        'Once the zone is back, you turn on **Multi-AZ**. RDS creates a **standby** copy of your database in a different zone, `us-east-1b`, and keeps it up to date **synchronously**: every change is copied to the standby as it happens. ' +
        'This helps protect you against both a failed DB instance and a zone going down.',
      metrics: [
        { id: 'db', label: 'Database', value: 'Running, with standby', tone: 'good' },
        { id: 'backups', label: 'Backups', value: '7 days, automatic', tone: 'good' },
      ],
      show: ['standby'],
      nodes: { standby: 'highlight', primary: 'highlight' },
      flows: [
        { edge: 'query', kind: 'request' },
        { edge: 'sync', kind: 'event', delayMs: 1300 },
        { edge: 'query', kind: 'response', delayMs: 2200 },
      ],
    },
    {
      // Concepts.MultiAZ.Failover (DNS record changed to the standby; typically 60 to 120 seconds; re-establish connections)
      id: 'failover',
      title: 'The zone fails again',
      badge: 'fix',
      text:
        '`us-east-1a` has another problem. This time RDS **fails over**: it promotes the standby and changes the **DNS record** behind your endpoint to point at it. ' +
        'Failover typically takes **60 to 120 seconds**. Your app reconnects to the **same endpoint name** and carries on, now talking to the database in `us-east-1b`.',
      callout: { type: 'key-idea', text: 'Make sure your app retries and reconnects. Existing connections drop during a failover.' },
      metrics: [
        { id: 'db', label: 'Database', value: 'Back in 1 to 2 min', tone: 'good' },
        { id: 'backups', label: 'Backups', value: '7 days, automatic', tone: 'good' },
      ],
      nodes: { aza: 'failed', primary: 'failed', standby: 'highlight' },
      flows: [
        { edge: 'query', kind: 'blocked', stopAt: 'primary' },
        { edge: 'query2', kind: 'request', delayMs: 1400 },
        { edge: 'query2', kind: 'response', delayMs: 2700 },
      ],
    },
    {
      // Concepts.MultiAZSingleStandby (can't serve reads; not a scaling solution), USER_WorkingWithAutomatedBackups (Multi-AZ DB cluster: two readable standbys)
      id: 'not-for-reads',
      title: 'A standby isn’t a helper',
      badge: 'build',
      text:
        'The standby is there to take over, not to share the work. You **can’t send read queries** to it, and AWS says plainly that Multi-AZ **isn’t a scaling solution** for reads. ' +
        '(A different option, a **Multi-AZ DB cluster**, has two standbys that can serve reads.) To spread out reads, you use **read replicas**, in the next lesson.',
      nodes: { standby: 'dim', primary: 'highlight' },
      flows: [
        { edge: 'query', kind: 'request', count: 3 },
        { edge: 'sync', kind: 'event', delayMs: 1200 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'RDS and Multi-AZ, recapped',
      badge: 'recap',
      text:
        '**RDS** runs a relational database for you: backups, patching, failure detection and recovery. Your app connects to its **endpoint name**. ' +
        '**Automated backups** let you restore to any point in your retention period, into a new instance. ' +
        '**Multi-AZ** keeps a synchronous **standby** in another zone. If the primary or its zone fails, RDS **fails over**, usually within a minute or two.',
      callout: { type: 'try-it', text: 'Go back to step 5, then jump to step 7. Same zone problem, very different day.' },
      nodes: { standby: 'highlight' },
      flows: [
        { edge: 'query', kind: 'request' },
        { edge: 'sync', kind: 'event', delayMs: 1300 },
        { edge: 'query', kind: 'response', delayMs: 2200 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'What is Amazon Relational Database Service (Amazon RDS)?', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html' },
    { title: 'Amazon RDS DB instances', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.DBInstance.html' },
    { title: 'Working with a DB instance in a VPC', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html' },
    { title: 'Introduction to backups', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html' },
    { title: 'Backup retention period', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html' },
    { title: 'Restoring a DB instance to a specified time for Amazon RDS', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html' },
    { title: 'Multi-AZ DB instance deployments for Amazon RDS', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html' },
    { title: 'Failing over a Multi-AZ DB instance for Amazon RDS', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html' },
  ],
};

export default lesson;
