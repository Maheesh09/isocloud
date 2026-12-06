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
  summary: 'Follow www.example.com from the address bar to an IP address, through a resolver, the DNS tree and Route 53. Then see why changes take time.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What a DNS resolver does',
    'The path: root → TLD → Route 53',
    'Hosted zones and A records',
    'How caching and TTL work',
    'Why a DNS change can take time, and how to plan for it',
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
        'Someone types `www.example.com` into their browser and presses Enter. But computers on the internet don’t find each other by name. They use **IP addresses**. ' +
        'So before the browser can send anything to your web server, it has to find out which address `www.example.com` belongs to. That lookup is called **DNS**.',
      callout: { type: 'key-idea', text: 'DNS turns domain names into the IP addresses that computers use to talk to each other.' },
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
        'First, the question goes to a **DNS resolver**. This is usually run by the person’s internet provider. ' +
        'The resolver is a go-between. It asks one name server after another on their behalf until it gets the answer (usually an IP address), then hands it back. ' +
        'That’s why it’s also called a **recursive name server**.',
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
        'The resolver doesn’t know the answer yet, so it starts at the very top of DNS. It sends the question to a **root name server**. ' +
        'The root server doesn’t have the address either. It points the resolver one level down, to the servers that handle `.com`.',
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
        '`.com` is a **top-level domain**, or TLD: the last part of a domain name. The resolver asks a **TLD name server for .com**. ' +
        'It replies with the names of the **four Route 53 name servers** for `example.com`. ' +
        'The resolver remembers them, so next time it can skip the root and TLD steps.',
      callout: { type: 'key-idea', text: 'Route 53 gives every hosted zone four **authoritative name servers**. These are the servers with the final, official answers for that domain.' },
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
        'The resolver picks one of the Route 53 name servers and asks it. Route 53 looks in the **hosted zone** for `example.com`. (A hosted zone is simply a container for a domain’s records.) ' +
        'It finds the record for `www.example.com` and sends back its value: your web server’s IP address, `192.0.2.44`.',
      callout: { type: 'key-idea', text: 'This record is an **A record**. It points a name at a resource, like a web server, using an IPv4 address.' },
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
        'The resolver passes the IP address back to the browser. Now the browser can send its request for `www.example.com` straight to `192.0.2.44`. ' +
        'Here that’s a web server on an EC2 instance, and it sends back the page.',
      callout: { type: 'key-idea', text: 'DNS only finds the address. The web request itself never passes through Route 53.' },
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
        'The resolver **remembers** (caches) the IP address for a while. How long is up to you: it’s the record’s **TTL**, short for time to live, in seconds. ' +
        'Until it runs out, the next person who asks gets the answer straight from the resolver. No trip to the root, the TLD or Route 53. ' +
        'The Route 53 name servers themselves are usually remembered for two days.',
      callout: { type: 'key-idea', text: '**TTL** is how long a resolver can keep a record’s answer before it has to ask Route 53 again.' },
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
        'But the resolver still has `192.0.2.44` saved, so it keeps sending people to the old address until the TTL runs out. ' +
        'Resolvers use their saved answer until then, and only after that do they ask Route 53 for the latest one.',
      callout: { type: 'watch-out', text: 'The longer the TTL, the longer a change (like a new IP address) takes to reach people.' },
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
        'Once the TTL runs out, the resolver asks Route 53 again, gets `192.0.2.99`, and people reach the new server. ' +
        'To keep that wait short next time, lower the TTL **before** you make a change.',
      callout: {
        type: 'watch-out',
        text: 'When you change a domain that’s already in use, AWS suggests setting a short TTL first, like **300 seconds**, and raising it again once you’ve confirmed everything works.',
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
        'Browser, then **resolver**, then **root** name server, then **.com TLD** name server, then **Route 53**, which answers from the hosted zone. ' +
        'The resolver hands back the IP address and keeps it for the record’s **TTL**. Only then does the browser connect to your server. ' +
        'If the site moves, people only follow once their resolver’s saved answer runs out.',
      callout: {
        type: 'try-it',
        text: 'Pointing at an AWS resource like a load balancer? Use an **alias record**. Unlike a CNAME record, it works at the zone apex (plain `example.com`), and Route 53 doesn’t charge for alias queries to AWS resources.',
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
