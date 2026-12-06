/**
 * Lesson 3 — Security groups vs network ACLs.
 *
 * Verified against the AWS VPC User Guide on 2026-12-06. Each AWS statement below matches the
 * page noted next to it in `sources`; wording stays close to the docs. Re-verify if you change
 * any claim.
 *
 * Deliberately NOT claimed (the docs don't say it): which filter is checked first. The lesson
 * only says the NACL applies when traffic enters and leaves the subnet, and the security group
 * at the instance.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - A blocked reply is drawn on its own edge (`reply`, web → user) so the dot can stop at the
 *   network ACL on the way out; it is the same wire as `web`.
 * - IP addresses use the documentation ranges (203.0.113.0/24), not real hosts.
 *
 * Scene: lesson 1's network (one request row at gy = 1.7), plus a second client on a lower row.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'security-groups-vs-nacls',
  order: 3,
  title: 'Security groups vs network ACLs',
  summary: 'Two firewalls guard your server. See how they differ — stateful vs stateless, allow vs deny, and why rule order matters.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Instance level vs subnet level',
    'Stateful vs stateless — and why replies get blocked',
    'What ephemeral ports are',
    'How to block one bad address',
    'How rules are evaluated, and why rule numbers matter',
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
      { id: 'sg', kind: 'sg', label: 'Security group', sublabel: 'instance level', pos: [5.2, 1.7], parent: 'subnet' },
      { id: 'nacl', kind: 'nacl', label: 'Network ACL', sublabel: 'subnet level', pos: [7.6, 1.7], parent: 'subnet' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [9.4, 1.7], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'User', sublabel: 'browser', pos: [13.2, 1.7] },
      { id: 'bad', kind: 'user', label: 'Bad client', sublabel: '203.0.113.7', pos: [13.2, 4] },
    ],
    edges: [
      { id: 'web', from: 'user', to: 'ec2', via: ['igw', 'nacl', 'sg'] },
      // The reply on its own (so it can be stopped on the way out).
      { id: 'reply', from: 'ec2', to: 'user', via: ['sg', 'nacl', 'igw'] },
      { id: 'bad', from: 'bad', to: 'ec2', via: ['igw', 'nacl', 'sg'] },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Two firewalls',
      badge: 'setup',
      text:
        'Here is the web server from lesson 1. It works: requests come in and responses go back out. ' +
        'On the way, traffic passes **two filters**: a **network ACL** and a **security group**. ' +
        'They look alike, but they behave very differently — and mixing them up is a classic way to break a working server.',
      callout: { type: 'key-idea', text: 'Watch where each dot stops. The difference between the two filters shows up there.' },
      metrics: [{ id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' }],
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // infrastructure-security (comparison table), vpc-network-acls, vpc-security-groups
      id: 'two-levels',
      title: 'Instance level vs subnet level',
      badge: 'build',
      text:
        'A **security group** works at the **instance level**: it applies to all instances associated with it. ' +
        'A **network ACL** works at the **subnet level**: it applies to all instances in the subnets it is associated with. ' +
        'Its rules are checked when traffic **enters and leaves the subnet**, not as traffic is routed within the subnet.',
      callout: { type: 'key-idea', text: 'Every subnet must be associated with a network ACL. If you don’t pick one, it uses the **default network ACL**.' },
      nodes: { sg: 'highlight', nacl: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // vpc-security-groups, security-group-rules
      id: 'stateful',
      title: 'Security groups remember',
      badge: 'build',
      text:
        'Our security group has one inbound rule: allow HTTPS (port `443`) from `0.0.0.0/0`. ' +
        'Security groups are **stateful**: responses to allowed inbound traffic are allowed to leave the instance, **regardless of the outbound rules**. ' +
        'So you only have to think about one direction: who may come in.',
      callout: {
        type: 'key-idea',
        text: 'A new security group has **no inbound rules** (nothing gets in) and one **outbound rule that allows all** outbound traffic.',
      },
      nodes: { sg: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // vpc-network-acls, custom-network-acl
      id: 'stateless',
      title: 'Network ACLs forget',
      badge: 'break',
      text:
        'Now we swap the default network ACL for a **custom** one with a single inbound rule: allow HTTPS (port `443`) from `0.0.0.0/0`. ' +
        'The request gets in… but the response never leaves. Network ACLs are **stateless**: responses to allowed inbound traffic are **not** automatically allowed. ' +
        'Every network ACL ends with an asterisk (`*`) rule that denies any packet no other rule matched — and no outbound rule matches the response.',
      callout: { type: 'watch-out', text: 'With a network ACL, return traffic must be explicitly allowed. For every rule you add, you need a rule that allows the response.' },
      metrics: [
        { id: 'page', label: 'Page loads', value: 'No', tone: 'bad' },
        { id: 'stops', label: 'Stops at', value: 'Network ACL (out)' },
      ],
      nodes: { nacl: 'blocked' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'reply', kind: 'blocked', stopAt: 'nacl', delayMs: 1600 },
      ],
    },
    {
      // custom-network-acl (Ephemeral ports)
      id: 'ephemeral-ports',
      title: 'Where the reply goes: ephemeral ports',
      badge: 'fix',
      text:
        'The response isn’t sent to port `443`. It goes to a port the **client** picked for this connection, called an **ephemeral port**. ' +
        'The range depends on the client: many Linux kernels use `32768-61000`, Windows Server 2008 and later use `49152-65535`, and NAT gateways and Elastic Load Balancing use `1024-65535`. ' +
        'To cover the different clients, we add an **outbound** rule: allow TCP ports `1024-65535` to `0.0.0.0/0`. The page loads again.',
      callout: { type: 'watch-out', text: 'An outbound rule for port `443` alone would not help: the response is going to the client’s ephemeral port.' },
      metrics: [{ id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' }],
      nodes: { nacl: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // security-group-rules
      id: 'bad-client',
      title: 'An unwanted visitor',
      badge: 'problem',
      text:
        'Your logs show one address, `203.0.113.7`, flooding the site with junk requests. You want to block just that address. ' +
        'Can the security group do it? No: security groups have **allow rules, but not deny rules**. ' +
        'Our rule allows `443` from `0.0.0.0/0`, and that includes the bad address.',
      metrics: [
        { id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' },
        { id: 'bad', label: 'Bad client', value: 'Allowed', tone: 'bad' },
      ],
      show: ['bad'],
      nodes: { bad: 'highlight' },
      flows: [
        { edge: 'bad', kind: 'request', count: 2 },
        { edge: 'web', kind: 'request', delayMs: 600 },
      ],
    },
    {
      // vpc-network-acls, nacl-rules, infrastructure-security
      id: 'deny-rule',
      title: 'A deny rule, in the right place',
      badge: 'fix',
      text:
        'Network ACL rules can **allow or deny**. Each rule has a number, and rules are evaluated **starting with the lowest number**: ' +
        'as soon as a rule matches, it applies, whatever any higher-numbered rule says. ' +
        'Our allow rule is number `100`, so we add rule `90`: **deny** all traffic from `203.0.113.7/32`. The bad client is stopped at the subnet edge; everyone else gets through.',
      callout: { type: 'key-idea', text: 'Network ACLs work well as a secondary control — for example, to deny a specific subset of traffic.' },
      metrics: [
        { id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' },
        { id: 'bad', label: 'Bad client', value: 'Blocked', tone: 'good' },
      ],
      nodes: { nacl: 'highlight' },
      flows: [
        { edge: 'bad', kind: 'blocked', stopAt: 'nacl' },
        { edge: 'web', kind: 'request', delayMs: 500 },
        { edge: 'web', kind: 'response', delayMs: 2100 },
      ],
    },
    {
      // nacl-rules, vpc-network-acls
      id: 'wrong-number',
      title: 'Break it: the wrong number',
      badge: 'break',
      text:
        'A teammate rebuilds the network ACL and gives the deny rule number `110` instead of `90`. ' +
        'Now rule `100` (allow `443` from anywhere) matches the bad traffic first, the rule is applied, and rule `110` is never evaluated. The bad client is back.',
      callout: {
        type: 'watch-out',
        text: 'Number rules in steps — for example, 10 or 100 apart — so you can insert a new rule in the right place later. Rule numbers run from 1 to 32766.',
      },
      metrics: [
        { id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' },
        { id: 'bad', label: 'Bad client', value: 'Allowed', tone: 'bad' },
      ],
      nodes: { nacl: 'highlight', bad: 'highlight' },
      flows: [{ edge: 'bad', kind: 'request', count: 2 }],
    },
    {
      // infrastructure-security, security-group-rules
      id: 'no-order',
      title: 'Fix it — and how security groups decide',
      badge: 'fix',
      text:
        'We renumber the deny rule to `90`, and the bad client is blocked again. ' +
        'Security groups don’t work this way: their rules have no numbers. A security group **evaluates all rules** before deciding whether to allow traffic. ' +
        'If several security groups are attached, their rules are combined into a single set.',
      metrics: [
        { id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' },
        { id: 'bad', label: 'Bad client', value: 'Blocked', tone: 'good' },
      ],
      nodes: { sg: 'highlight' },
      flows: [
        { edge: 'bad', kind: 'blocked', stopAt: 'nacl' },
        { edge: 'web', kind: 'request', delayMs: 500 },
        { edge: 'web', kind: 'response', delayMs: 2100 },
      ],
    },
    {
      // infrastructure-security (comparison table)
      id: 'recap',
      title: 'Side by side',
      badge: 'recap',
      text:
        '**Security group:** instance level · allow rules only · evaluates all rules · stateful, so return traffic is allowed automatically. ' +
        '**Network ACL:** subnet level · allow and deny rules · evaluated in order, lowest number first, until one matches · stateless, so return traffic must be allowed explicitly.',
      callout: { type: 'try-it', text: 'Go back to step 4 and watch the response bounce off the network ACL on its way out.' },
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'Control traffic to your AWS resources using security groups', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html' },
    { title: 'Security group rules', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html' },
    { title: 'Control subnet traffic with network access control lists', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html' },
    { title: 'Network ACL rules', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nacl-rules.html' },
    { title: 'Default network ACL for a VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/default-network-acl.html' },
    { title: 'Custom network ACLs for your VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/custom-network-acl.html' },
    { title: 'Infrastructure security in Amazon VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html' },
  ],
};

export default lesson;
