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
  summary: 'Two firewalls guard your server. See how they differ: one remembers and one forgets, one can only allow and one can also deny. And why rule order matters.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Instance level vs subnet level',
    'Stateful vs stateless, and why replies get blocked',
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
        'This is the web server from lesson 1, and it works. Requests come in, responses go out. ' +
        'On the way, traffic passes **two filters**: a **network ACL** and a **security group**. ' +
        'They sound alike, but they behave very differently. Mixing them up is a classic way to break a server that was working fine.',
      callout: { type: 'key-idea', text: 'Keep an eye on where each dot stops. That’s where the difference shows.' },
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
        'A **security group** works at the **instance level**. It applies to every instance you attach it to. ' +
        'A **network ACL** works at the **subnet level**. It applies to every instance in the subnets it’s linked to. ' +
        'Its rules are checked when traffic **enters or leaves the subnet**, not when traffic moves around inside it.',
      callout: { type: 'key-idea', text: 'Every subnet has to be linked to a network ACL. If you don’t choose one, it gets the **default network ACL**.' },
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
        'Security groups are **stateful**, which means they remember. If a request was allowed in, its response is allowed back out, **whatever the outbound rules say**. ' +
        'So you only need to think about one direction: who’s allowed in.',
      callout: {
        type: 'key-idea',
        text: 'A new security group starts with **no inbound rules** (nothing gets in) and one **outbound rule that allows everything** out.',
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
        'Now we swap the default network ACL for a **custom** one. It has a single inbound rule: allow HTTPS (port `443`) from `0.0.0.0/0`. ' +
        'The request gets in… but the response never leaves. Network ACLs are **stateless**, which means they forget. A response is **not** let out just because its request was let in. ' +
        'Every network ACL ends with a catch-all rule, marked `*`, that denies anything no other rule matched. No outbound rule matches the response, so it’s denied.',
      callout: { type: 'watch-out', text: 'With a network ACL, you have to allow return traffic yourself. For every rule you add, you need a matching rule that lets the response through.' },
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
        'Here’s the catch: the response isn’t sent to port `443`. It goes to a port the **client** picked for this connection, called an **ephemeral port**. ' +
        'Which port depends on the client. Many Linux systems use `32768-61000`, Windows Server 2008 and later use `49152-65535`, and NAT gateways and Elastic Load Balancing use `1024-65535`. ' +
        'To cover all of them, we add an **outbound** rule that allows TCP ports `1024-65535` to `0.0.0.0/0`. The page loads again.',
      callout: { type: 'watch-out', text: 'An outbound rule for port `443` alone wouldn’t help. The response is heading to the client’s ephemeral port, not to 443.' },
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
        'Your logs show one address, `203.0.113.7`, flooding the site with junk requests. You want to block just that one address. ' +
        'Can the security group do it? No. Security groups only have **allow rules**. There’s no such thing as a deny rule. ' +
        'And our rule allows `443` from `0.0.0.0/0`, which includes the bad address.',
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
        'Network ACL rules can **allow or deny**. Each rule has a number, and they’re checked **from the lowest number up**. ' +
        'The first rule that matches wins, no matter what the higher-numbered rules say. ' +
        'Our allow rule is number `100`, so we add rule `90`: **deny** all traffic from `203.0.113.7/32`. The bad client gets stopped at the edge of the subnet, and everyone else gets through.',
      callout: { type: 'key-idea', text: 'This is where network ACLs shine: as a second line of defence, for example to deny one specific slice of traffic.' },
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
        'Now rule `100` (allow `443` from anywhere) matches the bad traffic first. It wins, and rule `110` never even gets a look. The bad client is back.',
      callout: {
        type: 'watch-out',
        text: 'Leave gaps between rule numbers, like 10 or 100 apart, so you can slot a new rule into the right place later. Rule numbers go from 1 to 32766.',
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
      title: 'Fix it, and how security groups decide',
      badge: 'fix',
      text:
        'We change the deny rule back to `90`, and the bad client is blocked again. ' +
        'Security groups don’t work like this at all. Their rules have no numbers. A security group looks at **all its rules** before deciding whether to let traffic through. ' +
        'And if you attach several security groups, their rules are simply combined into one set.',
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
        '**Security group:** works on the instance. Allow rules only. Looks at all its rules. Stateful, so replies are let back out automatically. ' +
        '**Network ACL:** works on the subnet. Allow and deny rules. Checks rules in order, lowest number first, until one matches. Stateless, so you have to allow replies yourself.',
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
