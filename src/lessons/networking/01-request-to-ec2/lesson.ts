/**
 * Lesson 1 — How a request reaches your EC2 instance.
 *
 * Verified against the AWS VPC User Guide on 2026-12-06 (roadmap task 7). Each AWS statement
 * below matches the page noted next to it in `sources`; wording stays close to the docs.
 * Re-verify if you change any claim.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Steps 4–5 show the request "stopping at the gateway". In reality, before the instance has a
 *   public IPv4 address there is nothing on the internet the user can send it to.
 * - The route table is not drawn as a block: it is not a hop on the path (step 9 says so).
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
      // how-it-works, what-is-amazon-vpc, amazon-vpc-limits
      id: 'vpc',
      title: 'Your own network: the VPC',
      badge: 'build',
      text:
        'The instance lives inside a **VPC**: a virtual network dedicated to your AWS account, logically isolated from other networks. ' +
        'Each VPC is created in one AWS Region. This one uses the address range `10.0.0.0/16`. ' +
        'Our VPC has no internet gateway yet, so there is no path between it and the internet. The request still cannot get in.',
      callout: { type: 'key-idea', text: 'Nothing on the internet can reach the instance until there is a path in. The next steps build that path.' },
      show: ['vpc'],
      nodes: { vpc: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'ec2' }],
    },
    {
      // configure-subnets, vpc-ip-addressing
      id: 'subnet',
      title: 'A slice of the network: the subnet',
      badge: 'build',
      text:
        'A **subnet** is a range of IP addresses in your VPC — here `10.0.1.0/24`. Each subnet must sit entirely within one **Availability Zone**. ' +
        'When the instance launches in this subnet, it gets a **private IP address** from the subnet’s range: `10.0.1.10`.',
      show: ['subnet'],
      nodes: { subnet: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'ec2' }],
    },
    {
      // VPC_Internet_Gateway, amazon-vpc-limits
      id: 'igw',
      title: 'A door to the internet',
      badge: 'build',
      text:
        'An **internet gateway** allows communication between your VPC and the internet. We attach one to the VPC. ' +
        'The request still stops here. To use an internet gateway you must also configure routing: the subnet needs a **route** that sends internet traffic to it.',
      callout: { type: 'watch-out', text: 'You can attach only one internet gateway to a VPC at a time.' },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'No', tone: 'bad' },
        { id: 'stops', label: 'Stops at', value: 'Internet gateway' },
      ],
      show: ['igw'],
      nodes: { igw: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // VPC_Route_Tables, subnet-route-tables, configure-subnets, vpc-ip-addressing
      id: 'route-table',
      title: 'A route to the gateway',
      badge: 'fix',
      text:
        'Every subnet is associated with a **route table**: a set of rules, called routes, that decide where traffic from the subnet goes. ' +
        'It already has a local route, `10.0.0.0/16 → local`, for communication within the VPC. ' +
        'We add `0.0.0.0/0 → internet gateway` (`0.0.0.0/0` means all IPv4 addresses). A subnet with a direct route to an internet gateway is a **public subnet**. ' +
        'The request still fails: the instance only has a private address, and private IPv4 addresses are not reachable over the internet.',
      callout: { type: 'key-idea', text: '**Public subnet** = a subnet with a direct route to an internet gateway.' },
      nodes: { subnet: 'highlight', igw: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // VPC_Internet_Gateway, vpc-ip-addressing
      id: 'public-ip',
      title: 'An address the internet can reach',
      badge: 'fix',
      text:
        'Instances in a public subnet need a **public IPv4 address** or an **Elastic IP address** to communicate with the internet. ' +
        'We give the instance a public IPv4 address. The internet gateway provides one-to-one NAT for it, translating between the public address and the instance’s private one. ' +
        'Now the request gets through the gateway… and is stopped right at the instance.',
      callout: { type: 'watch-out', text: 'Private IPv4 addresses like `10.0.1.10` are not reachable over the internet.' },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'No', tone: 'bad' },
        { id: 'stops', label: 'Stops at', value: 'The instance' },
      ],
      nodes: { ec2: 'highlight' },
      flows: [{ edge: 'web', kind: 'blocked', stopAt: 'ec2' }],
    },
    {
      // vpc-security-groups, security-group-rules, infrastructure-security
      id: 'security-group',
      title: 'The instance’s firewall: security groups',
      badge: 'fix',
      text:
        'A **security group** controls the traffic allowed to reach and leave the resources it is associated with — a virtual firewall at the instance level. ' +
        'Our instance has a new security group, and a new security group has **no inbound rules**, so no inbound traffic is allowed. That is what blocked the request. ' +
        'Security groups only have **allow rules**, so we add one: inbound HTTPS (port `443`) from `0.0.0.0/0`. Now the request reaches the server, and the response goes back out.',
      callout: {
        type: 'key-idea',
        text: 'Security groups are **stateful**: responses to allowed inbound traffic are allowed to leave, regardless of the outbound rules.',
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
      // vpc-network-acls, nacl-rules, default-network-acl, custom-network-acl
      id: 'nacl',
      title: 'The subnet’s filter: network ACLs',
      badge: 'build',
      text:
        'There is one more filter, at the subnet level: the **network ACL**. Every subnet is associated with one; if you don’t choose, it uses the default network ACL. ' +
        'Network ACLs are **stateless**, and each numbered rule can **allow or deny**. Rules are checked from the lowest number, and the first match applies. ' +
        'The default network ACL allows all traffic in and out, so nothing changes here.',
      callout: {
        type: 'watch-out',
        text: 'A custom network ACL **blocks all traffic** until you add rules. Because it is stateless, a web server’s subnet also needs an **outbound** rule that allows the responses to the client’s ephemeral ports.',
      },
      show: ['nacl'],
      nodes: { nacl: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // infrastructure-security, VPC_Route_Tables
      id: 'round-trip',
      title: 'The full round trip',
      badge: 'recap',
      text:
        'Here is the whole trip. The request comes from the internet through the internet gateway, passes the network ACL at the subnet level and the security group at the instance level, ' +
        'and reaches the web server. The response goes back the same way.',
      callout: {
        type: 'key-idea',
        text: 'The route table is not a stop on the path. It is the set of rules that decides where traffic goes.',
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
        'a public IPv4 address (or Elastic IP address) on the instance; a security group rule that allows the traffic in; and a network ACL that allows it in and out. ' +
        'If any one is missing, the request stops.',
      callout: { type: 'try-it', text: 'Go back to any step and watch where the dot stops.' },
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'What is Amazon VPC?', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html' },
    { title: 'How Amazon VPC works', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/how-it-works.html' },
    { title: 'Amazon VPC quotas', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/amazon-vpc-limits.html' },
    { title: 'Subnets for your VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html' },
    { title: 'IP addressing for your VPCs and subnets', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-ip-addressing.html' },
    { title: 'Enable internet access for a VPC using an internet gateway', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html' },
    { title: 'Configure route tables', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html' },
    { title: 'Subnet route tables', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/subnet-route-tables.html' },
    { title: 'Control traffic to your AWS resources using security groups', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html' },
    { title: 'Security group rules', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html' },
    { title: 'Default security groups for your VPCs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/default-security-group.html' },
    { title: 'Infrastructure security in Amazon VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html' },
    { title: 'Control subnet traffic with network access control lists', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html' },
    { title: 'Network ACL rules', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nacl-rules.html' },
    { title: 'Default network ACL for a VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/default-network-acl.html' },
    { title: 'Custom network ACLs for your VPC', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/custom-network-acl.html' },
  ],
};

export default lesson;
