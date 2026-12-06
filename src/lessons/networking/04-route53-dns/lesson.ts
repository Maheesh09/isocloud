/**
 * Lesson 4 — How DNS finds your server (Route 53).
 *
 * Verified against the Amazon Route 53 Developer Guide on 2026-12-06. Steps 1–6 follow the
 * numbered walkthrough in "How DNS routes traffic to your web application" (welcome-dns-service),
 * including its example IP address 192.0.2.44. Re-verify if you change any claim.
 *
 * Deliberately NOT claimed: what exactly the root name server replies (the walkthrough only says
 * the resolver asks it, then asks a .com TLD name server). The text says the root server points
 * the resolver onward, nothing more.
 *
 * Teaching simplifications (visual only):
 * - One DNS resolver, one root server, one TLD server and one Route 53 block stand for the many
 *   real servers (there are four Route 53 name servers per hosted zone; the text says so).
 * - IP addresses are from the documentation range 192.0.2.0/24.
 *
 * Scene (placed by screen position: x ∝ gx − gy, y ∝ gx + gy): the VPC top left, the user to its
 * right, the resolver on a straight line below the user, and the three name servers in one screen row below.
 * The new web server takes the old one's place: the old one is hidden from step 9 on.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'route53-dns',
  order: 4,
  title: 'How DNS finds your server',
  summary: 'Follow www.example.com from the address bar to an IP address — through a resolver, the DNS tree and Route 53 — and see why changes take time.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What a DNS resolver does',
    'The path: root → TLD → Route 53',
    'Hosted zones and A records',
    'How caching and TTL work',
    'Why a DNS change can take time — and how to plan for it',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [7, 4.4] },
      { id: 'subnet', kind: 'subnet', label: 'Public subnet', pos: [1.2, 0.8], size: [4, 2.8], parent: 'vpc' },
      { id: 'ec2', kind: 'ec2', label: 'Web server', sublabel: '192.0.2.44', pos: [3, 1.5], parent: 'subnet' },
      { id: 'ec2new', kind: 'ec2', label: 'New web server', sublabel: '192.0.2.99', pos: [3, 1.5], parent: 'subnet' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [5.8, 1.5], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'User', sublabel: 'www.example.com', pos: [10, 1.5] },
      { id: 'resolver', kind: 'dns', label: 'DNS resolver', sublabel: 'your ISP', pos: [10, 6] },
      { id: 'root', kind: 'dns', label: 'Root name server', pos: [10.5, 12.5] },
      { id: 'tld', kind: 'dns', label: 'TLD name server', sublabel: '.com', pos: [13.75, 9.25] },
      { id: 'r53', kind: 'route53', label: 'Route 53', sublabel: 'example.com zone', pos: [17, 6] },
    ],
    edges: [
      { id: 'ask', from: 'user', to: 'resolver' },
      { id: 'root', from: 'resolver', to: 'root' },
      { id: 'tld', from: 'resolver', to: 'tld' },
      { id: 'r53', from: 'resolver', to: 'r53' },
      { id: 'web', from: 'user', to: 'ec2', via: ['igw'] },
      { id: 'web2', from: 'user', to: 'ec2new', via: ['igw'] },
    ],
  },

  steps: [
    {
      // welcome-dns-service (step 1)
      id: 'the-goal',
      title: 'A name, not an address',
      badge: 'setup',
      text:
        'A user types `www.example.com` into the browser and presses Enter. But computers on the internet find each other by **IP address**, not by name. ' +
        'Before the browser can send a single request to your web server, it has to find out which address `www.example.com` stands for. That lookup is **DNS**.',
      callout: { type: 'key-idea', text: 'DNS translates domain names into the IP addresses that computers use to talk to each other.' },
      metrics: [
        { id: 'ip', label: 'IP address', value: 'Unknown', tone: 'bad' },
        { id: 'page', label: 'Page loads', value: 'No', tone: 'bad' },
      ],
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'user' }],
    },
    {
      // welcome-dns-service (step 2), route-53-concepts (DNS resolver)
      id: 'resolver',
      title: 'Ask the resolver',
      badge: 'build',
      text:
        'The request for `www.example.com` goes to a **DNS resolver**, typically run by the user’s internet service provider. ' +
        'The resolver is a go-between: it asks a sequence of name servers on the user’s behalf until it gets the answer — usually an IP address — and hands it back. ' +
        'That is why it is also called a **recursive name server**.',
      show: ['resolver'],
      nodes: { resolver: 'highlight' },
      flows: [{ edge: 'ask', kind: 'request' }],
    },
    {
      // welcome-dns-service (step 3)
      id: 'root',
      title: 'Start at the top: the root',
      badge: 'build',
      text:
        'The resolver doesn’t know the answer yet, so it starts at the top of DNS: it forwards the request for `www.example.com` to a **DNS root name server**. ' +
        'The root server doesn’t have the address either. It points the resolver one level down, towards the servers for `.com`.',
      show: ['root'],
      nodes: { root: 'highlight' },
      flows: [
        { edge: 'root', kind: 'request' },
        { edge: 'root', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // welcome-dns-service (step 4), route-53-concepts (TLD), SOA-NSrecords
      id: 'tld',
      title: 'One level down: .com',
      badge: 'build',
      text:
        '`.com` is a **top-level domain** (TLD) — the last part of a domain name. The resolver forwards the request to a **TLD name server for .com**. ' +
        'It replies with the names of the **four Route 53 name servers** for `example.com`. ' +
        'The resolver caches them, so next time it can skip the root and TLD steps.',
      callout: { type: 'key-idea', text: 'Route 53 gives every hosted zone four **authoritative name servers**: the servers with the definitive answers for that domain.' },
      show: ['tld'],
      nodes: { tld: 'highlight' },
      flows: [
        { edge: 'tld', kind: 'request' },
        { edge: 'tld', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // welcome-dns-service (steps 5–6), hosted-zones-working-with, ResourceRecordTypes (A)
      id: 'route53',
      title: 'Route 53 has the answer',
      badge: 'build',
      text:
        'The resolver picks one of the Route 53 name servers and asks it. Route 53 looks in the **hosted zone** for `example.com` — a container for records — ' +
        'finds the record for `www.example.com`, and returns its value: the web server’s IP address, `192.0.2.44`.',
      callout: { type: 'key-idea', text: 'The record here is an **A record**: it routes traffic to a resource, such as a web server, using an IPv4 address.' },
      show: ['r53'],
      nodes: { r53: 'highlight' },
      flows: [
        { edge: 'r53', kind: 'request' },
        { edge: 'r53', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // welcome-dns-service (steps 7–9)
      id: 'connect',
      title: 'Now the browser can connect',
      badge: 'fix',
      text:
        'The resolver returns the IP address to the browser. The browser sends its request for `www.example.com` to `192.0.2.44` — ' +
        'here, a web server on an EC2 instance — and the server returns the page.',
      callout: { type: 'key-idea', text: 'DNS only finds the address. The web request itself never goes through Route 53.' },
      metrics: [
        { id: 'ip', label: 'IP address', value: '192.0.2.44', tone: 'good' },
        { id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' },
      ],
      nodes: { ec2: 'highlight' },
      flows: [
        { edge: 'ask', kind: 'response' },
        { edge: 'web', kind: 'request', delayMs: 1300 },
        { edge: 'web', kind: 'response', delayMs: 2800 },
      ],
    },
    {
      // welcome-dns-service (step 7 note, step 4), resource-record-sets-values-basic (TTL), route-53-concepts (TTL)
      id: 'cache',
      title: 'Next time: the cache',
      badge: 'build',
      text:
        'The resolver **caches** the IP address for an amount of time that you choose: the record’s **TTL** (time to live), in seconds. ' +
        'Until it expires, the next user who asks gets the answer straight from the resolver — no trip to the root, the TLD or Route 53. ' +
        'The Route 53 name servers themselves are typically cached for two days.',
      callout: { type: 'key-idea', text: '**TTL** = how long a resolver may keep a record’s value before asking Route 53 for the current one.' },
      nodes: { resolver: 'highlight' },
      flows: [
        { edge: 'ask', kind: 'request' },
        { edge: 'ask', kind: 'response', delayMs: 1100 },
        { edge: 'web', kind: 'request', delayMs: 2000 },
      ],
    },
    {
      // resource-record-sets-values-basic (TTL), route-53-concepts (TTL)
      id: 'break-it',
      title: 'Break it: moving servers',
      badge: 'break',
      text:
        'You move the site to a **new server** at `192.0.2.99`, update the A record in Route 53, and shut the old server down. ' +
        'But the resolver still has `192.0.2.44` in its cache, so it keeps sending users to the old address until the TTL runs out. ' +
        'Recursive resolvers use the values in their cache before they ask Route 53 for the latest information.',
      callout: { type: 'watch-out', text: 'The longer the TTL, the longer a change — such as a new IP address — takes to reach users.' },
      metrics: [
        { id: 'ip', label: 'IP address', value: '192.0.2.44 (old)', tone: 'bad' },
        { id: 'page', label: 'Page loads', value: 'No', tone: 'bad' },
      ],
      nodes: { ec2: 'failed' },
      flows: [
        { edge: 'ask', kind: 'request' },
        { edge: 'ask', kind: 'response', delayMs: 1100 },
        { edge: 'web', kind: 'dropped', stopAt: 'ec2', delayMs: 2000 },
      ],
    },
    {
      // resource-record-sets-values-basic (TTL recommendation)
      id: 'fix-it',
      title: 'Fix it: plan the TTL',
      badge: 'fix',
      text:
        'Once the TTL expires, the resolver asks Route 53 again, gets `192.0.2.99`, and users reach the new server. ' +
        'To make the wait short next time, lower the TTL **before** you make a change.',
      callout: {
        type: 'watch-out',
        text: 'When you change a domain that is already in use, AWS recommends a shorter TTL first, such as **300 seconds**, and increasing it after you confirm the new settings are correct.',
      },
      metrics: [
        { id: 'ip', label: 'IP address', value: '192.0.2.99', tone: 'good' },
        { id: 'page', label: 'Page loads', value: 'Yes', tone: 'good' },
      ],
      show: ['ec2new'],
      nodes: { ec2: 'hidden', ec2new: 'highlight', r53: 'highlight' },
      flows: [
        { edge: 'r53', kind: 'request' },
        { edge: 'r53', kind: 'response', delayMs: 1300 },
        { edge: 'web2', kind: 'request', delayMs: 2600 },
        { edge: 'web2', kind: 'response', delayMs: 4000 },
      ],
    },
    {
      // resource-record-sets-choosing-alias-non-alias
      id: 'recap',
      title: 'The whole lookup',
      badge: 'recap',
      text:
        'Browser → **resolver** → **root** name server → **.com TLD** name server → **Route 53**, which answers from the hosted zone. ' +
        'The resolver returns the IP address and caches it for the record’s **TTL**; only then does the browser connect to your server. ' +
        'If the site moves, users follow only after their resolver’s cached answer expires.',
      callout: {
        type: 'try-it',
        text: 'For AWS resources such as a load balancer, use an **alias record**: unlike a CNAME, it can sit at the zone apex (`example.com`), and Route 53 doesn’t charge for alias queries to AWS resources.',
      },
      nodes: { ec2: 'hidden' },
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'How DNS routes traffic to your web application', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/welcome-dns-service.html' },
    { title: 'Amazon Route 53 concepts', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/route-53-concepts.html' },
    { title: 'Working with hosted zones', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/hosted-zones-working-with.html' },
    { title: 'Supported DNS record types', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/ResourceRecordTypes.html' },
    { title: 'NS and SOA records that Route 53 creates for a public hosted zone', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/SOA-NSrecords.html' },
    { title: 'Values that you specify when you create or edit records (TTL)', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-values-basic.html' },
    { title: 'Choosing between alias and non-alias records', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html' },
  ],
};

export default lesson;
