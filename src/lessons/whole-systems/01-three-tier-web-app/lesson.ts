/**
 * Whole systems lesson 1: a classic three-tier web app (public subnets for the load balancer,
 * private subnets for the app servers and the database, two Availability Zones, security groups
 * chained tier to tier, the full request path).
 *
 * Verified against the Amazon VPC User Guide, the Elastic Load Balancing User Guide and the
 * Amazon RDS User Guide on 2026-12-16. Each AWS statement below matches the page noted next to it
 * in `sources`. Re-verify if you change any claim. Voice: plain and human, no em or en dashes.
 *
 * The tiers follow AWS's "VPC with servers in private subnets and NAT" example (load balancer
 * nodes in public subnets, servers in private subnets in two zones) plus a database tier in
 * private subnets, as in the "VPC for web and database servers" example and the RDS VPC guide.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The load balancer is drawn as one block between the two public subnets. In AWS it has a
 *   node in each public subnet; step 3 says so.
 * - Security groups are not drawn as blocks. A query turned away by the database's security
 *   group is drawn as a blocked dot stopping at the database.
 * - The database is a single DB instance in zone a; its DB subnet group spans both private
 *   database subnets. A Multi-AZ standby is left to the RDS and Multi-AZ lesson (step 5 says so).
 * - Many three-tier designs also have a separate web tier behind its own internal load balancer
 *   (described in "How Elastic Load Balancing works"). Here the tiers are kept to front door,
 *   app servers and database so the security group chain stays easy to follow.
 * - The NAT gateway the app servers would use for outgoing internet access is not drawn; step 4's
 *   callout says private servers need a NAT device to reach the internet.
 * - IP addresses are example private addresses. Subnet plates show their tier and zone, not their
 *   CIDR ranges, so the labels fit.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one VPC. Tiers run along gx (database subnets at the
 * back left, app subnets in the middle, public subnets nearest the internet); zones run along gy
 * (zone a behind, zone b in front). The main path runs on the gap between the zones (gy 4.35) from
 * the visitor through the internet gateway to the load balancer, then turns up or down to a server.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'whole-systems',
  slug: 'three-tier-web-app',
  order: 1,
  title: 'A classic three-tier web app',
  summary: 'Put a load balancer, app servers and a database together in one VPC across two zones, and see how security groups let each tier talk only to the next.',
  minutes: 11,
  level: 'beginner',
  outcomes: [
    'Which tiers go in public subnets and which go in private ones',
    'Why the app is spread across two Availability Zones',
    'How chained security groups let each tier reach only the next one',
    'The full path of one request, from visitor to database and back',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [16.6, 8.7] },
      // Zone a (behind)
      { id: 'dba', kind: 'subnet', label: 'Database', sublabel: 'private, AZ a', pos: [1.2, 0.9], size: [3.4, 2.8], parent: 'vpc' },
      { id: 'appa', kind: 'subnet', label: 'App', sublabel: 'private, AZ a', pos: [5.6, 0.9], size: [4, 2.8], parent: 'vpc' },
      { id: 'puba', kind: 'subnet', label: 'Public', sublabel: 'AZ a', pos: [10.6, 0.9], size: [2.8, 2.8], parent: 'vpc' },
      // Zone b (in front)
      { id: 'dbb', kind: 'subnet', label: 'Database', sublabel: 'private, AZ b', pos: [1.2, 5.1], size: [3.4, 2.8], parent: 'vpc' },
      { id: 'appb', kind: 'subnet', label: 'App', sublabel: 'private, AZ b', pos: [5.6, 5.1], size: [4, 2.8], parent: 'vpc' },
      { id: 'pubb', kind: 'subnet', label: 'Public', sublabel: 'AZ b', pos: [10.6, 5.1], size: [2.8, 2.8], parent: 'vpc' },
      // Blocks
      { id: 'db', kind: 'rds', label: 'shop-db', sublabel: 'RDS, MySQL', pos: [3.5, 2.6], parent: 'dba' },
      { id: 'ec2a', kind: 'ec2', label: 'App server A', sublabel: '10.0.2.10', pos: [8.3, 2.6], parent: 'appa' },
      { id: 'ec2b', kind: 'ec2', label: 'App server B', sublabel: '10.0.3.10', pos: [8.3, 6.8], parent: 'appb' },
      { id: 'alb', kind: 'alb', label: 'Load balancer', sublabel: 'internet-facing', pos: [12, 4.35], parent: 'vpc' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [15.2, 4.35], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'Visitors', sublabel: 'browsers', pos: [19.2, 4.35] },
    ],
    edges: [
      { id: 'front', from: 'user', to: 'alb', via: ['igw'] },
      { id: 'a', from: 'user', to: 'ec2a', via: ['igw', 'alb'] },
      { id: 'b', from: 'user', to: 'ec2b', via: ['igw', 'alb'] },
      { id: 'qa', from: 'ec2a', to: 'db' },
      { id: 'qb', from: 'ec2b', to: 'db' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Three parts, one shop',
      badge: 'setup',
      text:
        'Your online shop needs three parts. A **front door** that visitors connect to, **app servers** that run your code, and a **database** that keeps the orders. ' +
        'Each part is called a **tier**, so this is a **three-tier** app. ' +
        'In this lesson you build all three in one VPC, and decide who is allowed to talk to whom.',
      callout: { type: 'key-idea', text: 'You’ve met each piece in earlier lessons. This one is about how they fit together.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Not yet' },
        { id: 'orders', label: 'Orders saved', value: 'No' },
      ],
      nodes: { user: 'highlight', vpc: 'highlight' },
    },
    {
      // configure-subnets (subnet in one AZ; separate AZs protect from one AZ failing), how-elastic-load-balancing-works (ALB needs at least two AZs), USER_VPC.WorkingWithRDSInstanceinaVPC (DB subnet group in at least two AZs)
      id: 'two-zones',
      title: 'Six subnets in two zones',
      badge: 'build',
      text:
        'A **subnet** lives entirely in **one Availability Zone**. Putting resources in separate zones protects your app if one zone fails. ' +
        'So you make six subnets, three in zone a and three in zone b: one **public** subnet for the front door, one **private** subnet for app servers, and one **private** subnet for the database. ' +
        'Why two zones for every tier? An Application Load Balancer needs subnets in at least two zones, and so does an RDS database.',
      show: ['dba', 'appa', 'puba', 'dbb', 'appb', 'pubb'],
      nodes: { dba: 'highlight', appa: 'highlight', puba: 'highlight', dbb: 'highlight', appb: 'highlight', pubb: 'highlight' },
    },
    {
      // configure-subnets (public: direct route to IGW; private: none), vpc-example-private-subnets-nat (LB node in each public subnet), how-elastic-load-balancing-works (internet-facing nodes have public IPs), vpc-example-web-database-servers (LB SG from 0.0.0.0/0 on listener port)
      id: 'front-door',
      title: 'The front door goes in public subnets',
      badge: 'build',
      text:
        'A **public subnet** has a direct route to an **internet gateway**. A **private subnet** doesn’t. ' +
        'Only the front door goes in the public subnets: an **internet-facing Application Load Balancer**, with a load balancer **node** in each public subnet. Its nodes have public IP addresses, so visitors can reach it, though it has nowhere to send requests yet. ' +
        'Its security group allows HTTPS on port `443` from `0.0.0.0/0`, meaning anyone.',
      callout: { type: 'key-idea', text: 'A public subnet is for things the internet must reach directly. Here, that’s only the load balancer.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'No servers yet', tone: 'warn' },
        { id: 'orders', label: 'Orders saved', value: 'No' },
      ],
      show: ['igw', 'alb'],
      nodes: { alb: 'highlight', igw: 'highlight', puba: 'highlight', pubb: 'highlight' },
      flows: [{ edge: 'front', kind: 'request', count: 2 }],
    },
    {
      // vpc-example-private-subnets-nat (servers in private subnets; SG source = LB SG on listener and health check ports), how-elastic-load-balancing-works (targets reached by private IP; no public IPs needed), configure-subnets (private subnet needs a NAT device for the internet)
      id: 'app-tier',
      title: 'App servers go in private subnets',
      badge: 'build',
      text:
        'The **app servers** go in the private app subnets, one in each zone. They don’t need public IP addresses: a load balancer sends requests to its targets using their **private IP addresses**. ' +
        'Their security group allows the app’s port and the **health check** port (the load balancer regularly checks that each server works), but only when the source is the **load balancer’s security group**. ' +
        'Pages load. But there’s no database yet, so orders have nowhere to go.',
      callout: { type: 'watch-out', text: 'Private servers can’t reach the internet on their own. For things like software updates they need a **NAT device**, as in the private subnets lesson.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'orders', label: 'Orders saved', value: 'No database yet', tone: 'warn' },
      ],
      show: ['ec2a', 'ec2b'],
      nodes: { ec2a: 'highlight', ec2b: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 700 },
        { edge: 'a', kind: 'response', delayMs: 1900 },
        { edge: 'b', kind: 'response', delayMs: 2600 },
      ],
    },
    {
      // USER_VPC.WorkingWithRDSInstanceinaVPC (DB subnet group: typically private subnets, at least two AZs; Public access option = public IP or not)
      id: 'data-tier',
      title: 'The database goes in private subnets too',
      badge: 'build',
      text:
        'The database is an **Amazon RDS** DB instance running MySQL. RDS places it using a **DB subnet group**: a set of subnets, typically private, with subnets in **at least two** Availability Zones. Ours holds the two private database subnets. ' +
        'You set **Public access** to **No**, so the DB instance gets no public IP address, only a private one. You also give it its own new security group.',
      callout: { type: 'try-it', text: 'This database runs in one zone. The RDS and Multi-AZ lesson shows how to add a standby in the other zone.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'orders', label: 'Orders saved', value: 'Not tested yet', tone: 'warn' },
      ],
      show: ['db'],
      nodes: { db: 'highlight', dba: 'highlight', dbb: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'a', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // security-group-rules (new SG has no inbound rules; allow rules only), vpc-example-web-database-servers (MySQL on 3306)
      id: 'break-it',
      title: 'Break it: the database turns everyone away',
      badge: 'break',
      text:
        'You open the shop, and the first order fails. The app servers try to reach the database on MySQL’s port `3306`, and nothing gets through. ' +
        'The database’s new security group has **no inbound rules**. That’s how every security group starts: no inbound traffic is allowed until you add a rule. ' +
        'And security groups only have allow rules, so with none, everything is turned away.',
      callout: { type: 'watch-out', text: 'A brand new security group blocks all incoming traffic. If a new tier can’t be reached, check its inbound rules first.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'orders', label: 'Orders saved', value: 'Failing', tone: 'bad' },
      ],
      nodes: { db: 'blocked' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 600 },
        { edge: 'qa', kind: 'blocked', stopAt: 'db', delayMs: 1500 },
        { edge: 'qb', kind: 'blocked', stopAt: 'db', delayMs: 2100 },
      ],
    },
    {
      // security-group-rules (security group referencing: affects all instances in the group, private IPs, rules not copied), vpc-example-web-database-servers (DB inbound 3306 from web server SG)
      id: 'fix-it',
      title: 'Fix it: let the app tier in',
      badge: 'fix',
      text:
        'You add one inbound rule to the database’s security group: TCP port `3306`, with the **app servers’ security group** as the source. ' +
        'Now any instance in that group can reach the database at its private IP address, and nothing else can. ' +
        'Add a third app server with the same security group, and it gets in too, with no rule to change.',
      callout: { type: 'key-idea', text: 'Naming a security group as the source means “these instances”, not “these addresses”. It doesn’t copy that group’s rules.' },
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'orders', label: 'Orders saved', value: 'Yes', tone: 'good' },
      ],
      nodes: { db: 'highlight' },
      flows: [
        { edge: 'qa', kind: 'request' },
        { edge: 'qb', kind: 'request', delayMs: 600 },
        { edge: 'qa', kind: 'response', delayMs: 1500 },
        { edge: 'qb', kind: 'response', delayMs: 2100 },
      ],
    },
    {
      // security-group-rules (architecture example: LB from 0.0.0.0/0, web from LB SG, DB from web SG), vpc-example-private-subnets-nat, vpc-example-web-database-servers
      id: 'the-chain',
      title: 'A chain of security groups',
      text:
        'Look at the three rules together. **Load balancer:** HTTPS `443` from `0.0.0.0/0`. **App servers:** the app’s port and health check port from the **load balancer’s** group. **Database:** `3306` from the **app servers’** group. ' +
        'Each tier lets in only the tier right in front of it. This is the pattern AWS’s VPC guide describes for a load balancer, servers and a database.',
      callout: { type: 'key-idea', text: 'Only the first link in the chain is open to the internet. Every other link names a security group, not an address range.' },
      nodes: { alb: 'highlight', ec2a: 'highlight', ec2b: 'highlight', db: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 600 },
        { edge: 'qa', kind: 'request', delayMs: 1500 },
        { edge: 'qb', kind: 'request', delayMs: 2100 },
      ],
    },
    {
      // how-elastic-load-balancing-works (internet-facing nodes; targets by private IP; another AZ when one has no healthy targets), configure-subnets, vpc-example-private-subnets-nat
      id: 'full-path',
      title: 'Follow one order all the way',
      badge: 'build',
      text:
        'A visitor clicks “Buy”. The request comes in through the **internet gateway** and reaches a **load balancer node** in a public subnet. ' +
        'The load balancer sends it to an app server in a private subnet, at its private IP address. The app server saves the order in the **database**, then its response goes back out through the load balancer. ' +
        'If one zone has no healthy targets, the load balancer can send traffic to healthy targets in the other zone.',
      metrics: [
        { id: 'site', label: 'Site up', value: 'Yes', tone: 'good' },
        { id: 'orders', label: 'Orders saved', value: 'Yes', tone: 'good' },
      ],
      nodes: { igw: 'highlight', alb: 'highlight', ec2a: 'highlight', db: 'highlight' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'qa', kind: 'request', delayMs: 1700 },
        { edge: 'qa', kind: 'response', delayMs: 2600 },
        { edge: 'a', kind: 'response', delayMs: 3400 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Three tiers, recapped',
      badge: 'recap',
      text:
        'Only the **load balancer** sits in **public subnets**. The **app servers** and the **database** sit in **private subnets**, and everything is spread over **two Availability Zones**. ' +
        'Security groups form a **chain**: the internet may reach the load balancer, the load balancer may reach the app servers, and the app servers may reach the database. Nothing skips a link.',
      callout: { type: 'try-it', text: 'Go back to step 6, then step 7. One rule, naming one security group, is the whole difference.' },
      flows: [
        { edge: 'a', kind: 'request' },
        { edge: 'b', kind: 'request', delayMs: 600 },
        { edge: 'qa', kind: 'request', delayMs: 1600 },
        { edge: 'a', kind: 'response', delayMs: 2700 },
      ],
    },
  ],

  // All read and checked on 2026-12-16.
  sources: [
    { title: 'Example: VPC with servers in private subnets and NAT', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-example-private-subnets-nat.html' },
    { title: 'Example: VPC for web and database servers', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-example-web-database-servers.html' },
    { title: 'Subnets for your VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html' },
    { title: 'Security group rules', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html' },
    { title: 'How Elastic Load Balancing works', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html' },
    { title: 'Working with a DB instance in a VPC', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html' },
  ],
};

export default lesson;
