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
  summary: 'Follow one request from a browser to a web server inside your VPC, and see every place it can get stuck.',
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
        'You’ve got a web server running on an EC2 instance. Someone types its address into their browser and waits. Nothing loads. ' +
        'Let’s find out why. Step by step, we’ll build everything the request needs to get in.',
      callout: { type: 'key-idea', text: 'Watch the dot. Where it stops is where the request gets stuck.' },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'No', tone: 'bad' },
        { id: 'stops', label: 'Stops at', value: 'Not sure yet' },
      ],
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'ec2' }],
    },
    {
      // how-it-works, what-is-amazon-vpc, amazon-vpc-limits
      id: 'vpc',
      title: 'Your own network: the VPC',
      badge: 'build',
      text:
        'Your instance lives inside a **VPC**, a virtual network that belongs to your AWS account. It’s kept separate from everyone else’s networks. ' +
        'A VPC lives in one AWS Region, and this one uses the address range `10.0.0.0/16`. ' +
        'Right now the VPC has no internet gateway, so there’s simply no path between it and the internet. The request can’t get in.',
      callout: { type: 'key-idea', text: 'Nothing on the internet can reach your instance until there’s a path in. That’s what the next steps build.' },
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
        'Inside the VPC you carve out **subnets**. A subnet is a smaller range of addresses taken from the VPC, here `10.0.1.0/24`. ' +
        'Each subnet lives in exactly one **Availability Zone**. ' +
        'When the instance starts in this subnet, it gets a **private IP address** from that range: `10.0.1.10`.',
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
        'Next we attach an **internet gateway** to the VPC. Think of it as the VPC’s door to the internet. ' +
        'But the request still stops here. A door is no use without directions to it, so the subnet also needs a **route** that sends internet traffic to the gateway.',
      callout: { type: 'watch-out', text: 'A VPC can only have one internet gateway attached at a time.' },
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
        'Every subnet has a **route table**: a list of rules, called routes, that decide where traffic from the subnet goes. ' +
        'It already has a local route, `10.0.0.0/16 → local`, so things inside the VPC can talk to each other. ' +
        'We add `0.0.0.0/0 → internet gateway`. (`0.0.0.0/0` means “every IPv4 address”.) A subnet with a direct route to an internet gateway is called a **public subnet**. ' +
        'Still no luck, though. The instance only has a private address, and private addresses can’t be reached from the internet.',
      callout: { type: 'key-idea', text: '**Public subnet** means a subnet with a direct route to an internet gateway.' },
      nodes: { subnet: 'highlight', igw: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // VPC_Internet_Gateway, vpc-ip-addressing
      id: 'public-ip',
      title: 'An address the internet can reach',
      badge: 'fix',
      text:
        'To talk to the internet, an instance in a public subnet needs a **public IPv4 address** or an **Elastic IP address**. So we give it a public IPv4 address. ' +
        'The internet gateway translates between that public address and the instance’s private one. (This is called one-to-one NAT.) ' +
        'Now the request makes it through the gateway… and gets stopped right at the instance.',
      callout: { type: 'watch-out', text: 'Private addresses like `10.0.1.10` can’t be reached over the internet.' },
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
        'Meet the **security group**: a virtual firewall for your instance. It decides what traffic is allowed in and out. ' +
        'Our instance has a brand new security group, and a new security group has **no inbound rules**. So nothing is allowed in. That’s what blocked us. ' +
        'Security groups only have **allow rules**, so we add one: let HTTPS (port `443`) in from `0.0.0.0/0`. The request reaches the server, and the response heads back out.',
      callout: {
        type: 'key-idea',
        text: 'Security groups are **stateful**. If a request was allowed in, its response is allowed back out, whatever the outbound rules say.',
      },
      metrics: [
        { id: 'reach', label: 'Reachable', value: 'Yes', tone: 'good' },
        { id: 'stops', label: 'Stops at', value: 'Nowhere' },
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
        'There’s one more filter, and this one guards the whole subnet: the **network ACL**. Every subnet has one. If you don’t pick one, the subnet uses the default network ACL. ' +
        'Network ACLs are **stateless**, and each numbered rule can **allow or deny** traffic. Rules are checked from the lowest number up, and the first one that matches wins. ' +
        'The default network ACL lets everything in and out, so nothing changes here.',
      callout: {
        type: 'watch-out',
        text: 'A custom network ACL **blocks all traffic** until you add rules. And because it’s stateless, a web server’s subnet also needs an **outbound** rule that lets responses go back to the client’s ephemeral ports. Lesson 3 shows what those are.',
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
        'Here’s the whole trip. The request comes in from the internet through the internet gateway. ' +
        'It passes the network ACL at the edge of the subnet, then the security group at the instance, and reaches the web server. ' +
        'The response travels back the same way.',
      callout: {
        type: 'key-idea',
        text: 'The route table isn’t a stop on the way. It’s the set of rules that decides where traffic goes.',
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
        'Getting the page to load takes **five things**, all at once: an internet gateway attached to the VPC; a `0.0.0.0/0` route to it in the subnet’s route table; ' +
        'a public IPv4 address (or Elastic IP address) on the instance; a security group rule that lets the traffic in; and a network ACL that lets it in and out. ' +
        'Miss any one of them, and the request stops.',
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
