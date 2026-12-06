/**
 * Compute lesson 1: The life of an EC2 instance (AMI, instance type, root volume, stop, start,
 * Elastic IP, terminate).
 *
 * Verified against the Amazon EC2 User Guide on 2026-12-06. Each AWS statement below matches the
 * page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes (see project memory).
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The root volume is drawn as its own block outside the VPC, linked to the instance. EBS volumes
 *   are not VPC resources; the link just means "attached".
 * - A request to an address nobody owns any more is drawn as a dot that fades at the internet
 *   gateway: there is no instance behind that address to deliver it to.
 * - A stopped instance is drawn dimmed; a terminated one is drawn failed.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row like lesson 1 of Networking (user, internet
 * gateway, instance), with the root volume straight in front of the instance.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'compute',
  slug: 'ec2-basics',
  order: 1,
  title: 'The life of an EC2 instance',
  summary: 'Launch a server, stop it, start it again and finally delete it, and see what changes at every step.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What an AMI and an instance type are',
    'Where an instance keeps its data',
    'When you pay, and when you don’t',
    'Why the public IP address changes, and how to keep it',
    'What terminating an instance really deletes',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [9.4, 4.4] },
      { id: 'subnet', kind: 'subnet', label: 'Public subnet', sublabel: '10.0.1.0/24', pos: [1.2, 0.8], size: [5.4, 2.8], parent: 'vpc' },
      { id: 'ec2', kind: 'ec2', label: 'Web server', sublabel: 't3.micro', pos: [3.2, 1.8], parent: 'subnet' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [8, 1.8], parent: 'vpc' },
      { id: 'user', kind: 'user', label: 'Visitor', sublabel: 'browser', pos: [12, 1.8] },
      { id: 'ebs', kind: 'ebs', label: 'Root volume', sublabel: 'EBS', pos: [3.2, 6.6] },
    ],
    edges: [
      { id: 'web', from: 'user', to: 'ec2', via: ['igw'] },
      { id: 'disk', from: 'ec2', to: 'ebs' },
    ],
  },

  steps: [
    {
      // ec2-instance-lifecycle
      id: 'the-goal',
      title: 'You need a server',
      badge: 'setup',
      text:
        'You want to put a website online, so you need a server to run it. With **Amazon EC2** you don’t buy a machine. You rent a virtual server, called an **instance**. ' +
        'In this lesson we follow one instance from the moment it’s launched to the moment it’s deleted, and watch what changes along the way. ' +
        'Right now there’s no instance, so a visitor’s request has nowhere to go.',
      callout: { type: 'key-idea', text: 'Keep an eye on the two cards: the instance’s **state**, and the **public IP address** visitors use to reach it.' },
      metrics: [
        { id: 'state', label: 'State', value: 'No instance', tone: 'bad' },
        { id: 'ip', label: 'Public IP', value: 'None', tone: 'bad' },
      ],
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // AMIs
      id: 'ami',
      title: 'Pick a starting image: the AMI',
      badge: 'build',
      text:
        'Every instance starts from an **AMI**, short for Amazon Machine Image. It holds the software the instance needs to set up and boot: the operating system, plus anything else baked into it. ' +
        'You **must** choose an AMI when you launch. ' +
        'The AMI also lists which storage volumes to attach to the new instance.',
      callout: { type: 'watch-out', text: 'An AMI belongs to one Region. To launch the same image somewhere else, you need a copy of the AMI in that Region.' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // instance-types, ec2-instance-lifecycle
      id: 'instance-type',
      title: 'Pick a size: the instance type',
      badge: 'build',
      text:
        'Next you choose an **instance type**. It decides the hardware your instance gets: how much computing power, how much memory, what kind of storage. ' +
        'Types are grouped into **families** for different jobs. For example, M and T types are general purpose, C types are tuned for computing, and R types are tuned for memory. ' +
        'We pick a small general purpose type, `t3.micro`, and press Launch. The instance goes from **pending** to **running**.',
      callout: { type: 'key-idea', text: 'From the moment it’s **running**, you pay for the instance by the second, with a one minute minimum.' },
      metrics: [
        { id: 'state', label: 'State', value: 'Running', tone: 'good' },
        { id: 'ip', label: 'Public IP', value: '203.0.113.10', tone: 'good' },
      ],
      show: ['ec2'],
      nodes: { ec2: 'highlight' },
    },
    {
      // RootDeviceStorage, AMIs (block device mapping)
      id: 'root-volume',
      title: 'Where its files live: the root volume',
      badge: 'build',
      text:
        'Your instance boots from its **root volume**. This volume holds a copy of the AMI’s image, and every instance has exactly one. ' +
        'Here the root volume is an **EBS volume**: a storage volume that’s separate from the instance and attached to it. ' +
        'Because it’s separate, you can stop the instance and start it later without losing what’s stored on it.',
      callout: { type: 'key-idea', text: 'Think of the instance as the computer, and the EBS volume as its hard drive. They’re two separate things that are connected.' },
      show: ['ebs'],
      nodes: { ebs: 'highlight' },
      flows: [
        { edge: 'disk', kind: 'request' },
        { edge: 'disk', kind: 'response', delayMs: 1300 },
      ],
    },
    {
      // using-instance-addressing, ec2-instance-lifecycle
      id: 'online',
      title: 'Visitors arrive',
      badge: 'fix',
      text:
        'We launched it into a public subnet and asked for a **public IPv4 address**, so it got one at launch: `203.0.113.10`. You saw how that works in Networking lesson 1. ' +
        'You hand that address out, visitors send requests to it, and the web server answers. ' +
        'Inside the VPC, the instance also has a private address, `10.0.1.10`.',
      metrics: [
        { id: 'state', label: 'State', value: 'Running', tone: 'good' },
        { id: 'ip', label: 'Public IP', value: '203.0.113.10', tone: 'good' },
      ],
      nodes: { ec2: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // ec2-instance-lifecycle (billing table, stop/start table), Stop_Start
      id: 'stop',
      title: 'Stop it for the night',
      badge: 'build',
      text:
        'Nobody visits at night, so you **stop** the instance to save money. It goes from **stopping** to **stopped**. ' +
        'While it’s stopped you don’t pay for the instance itself. You **do** still pay to store its EBS volumes. ' +
        'The root volume and everything on it are kept, ready for when you start it again. Visitors get no answer for now.',
      callout: { type: 'watch-out', text: 'Some instance types also have **instance store** disks, built into the host computer. Anything on those is erased when you stop the instance.' },
      metrics: [
        { id: 'state', label: 'State', value: 'Stopped', tone: 'warn' },
        { id: 'ip', label: 'Public IP', value: 'Released', tone: 'bad' },
      ],
      nodes: { ec2: 'dim', ebs: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // using-instance-addressing, ec2-instance-lifecycle, Stop_Start
      id: 'break-it',
      title: 'Break it: a new address',
      badge: 'break',
      text:
        'In the morning you **start** the instance again. It’s running, and its files are all there. But visitors still can’t reach it. ' +
        'When an instance stops, AWS **releases** its automatic public IP address. When it starts again, it gets a **new** one, here `198.51.100.24`. ' +
        'Everyone is still sending requests to the old address, and nothing is there anymore. (The private address, `10.0.1.10`, stays the same.)',
      callout: { type: 'watch-out', text: 'An automatic public IP address only lasts until the instance stops. Never hand it out as your site’s permanent address.' },
      metrics: [
        { id: 'state', label: 'State', value: 'Running', tone: 'good' },
        { id: 'ip', label: 'Public IP', value: '198.51.100.24 (new)', tone: 'bad' },
      ],
      nodes: { ec2: 'highlight' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // elastic-ip-addresses-eip, ec2-instance-lifecycle
      id: 'fix-it',
      title: 'Fix it: an Elastic IP address',
      badge: 'fix',
      text:
        'The fix is an **Elastic IP address**: a public IPv4 address that’s allocated to your AWS account and stays yours until you release it. ' +
        'You attach it to the instance, and now it **stays** attached when you stop and start. ' +
        'Visitors use that address, and it doesn’t change again.',
      callout: {
        type: 'watch-out',
        text: 'Public IPv4 addresses cost money. AWS charges for every Elastic IP address in your account, even one that isn’t attached to anything. (A domain name pointing at your server, like in the Route 53 lesson, also helps.)',
      },
      metrics: [
        { id: 'state', label: 'State', value: 'Running', tone: 'good' },
        { id: 'ip', label: 'Public IP', value: '203.0.113.50 (Elastic)', tone: 'good' },
      ],
      nodes: { ec2: 'highlight' },
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'web', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // terminating-instances, preserving-volumes-on-termination, ec2-instance-lifecycle
      id: 'terminate',
      title: 'Terminate means gone',
      badge: 'break',
      text:
        'Months later the site moves elsewhere, so you **terminate** the instance. This is not like stopping. A terminated instance can’t be started again, and you can’t connect to it. ' +
        'By default, the root volume that was attached at launch is **deleted** along with it, so the files on it are gone too. ' +
        'You stop paying for the instance once it’s shutting down.',
      callout: {
        type: 'watch-out',
        text: 'Copy anything you want to keep before you terminate. You can launch a new instance from the same AMI, but it starts fresh. And release the Elastic IP address if you no longer need it, because you’re still charged for it.',
      },
      metrics: [
        { id: 'state', label: 'State', value: 'Terminated', tone: 'bad' },
        { id: 'ip', label: 'Public IP', value: 'None', tone: 'bad' },
      ],
      nodes: { ec2: 'failed', ebs: 'hidden' },
      flows: [{ edge: 'web', kind: 'dropped', stopAt: 'igw' }],
    },
    {
      // all sources
      id: 'recap',
      title: 'One instance, start to finish',
      badge: 'recap',
      text:
        'You launch an instance from an **AMI** and pick an **instance type** for its hardware. It boots from a **root volume**, here an EBS volume. ' +
        '**Running** costs money by the second. **Stopped** costs nothing for the instance, but you still pay for its volumes, and it loses its automatic public IP address. ' +
        'An **Elastic IP address** stays put. **Terminated** is permanent, and by default takes the root volume with it.',
      callout: { type: 'try-it', text: 'Go back to step 7 and watch the visitor’s request fade at the gateway. Nothing owns that old address anymore.' },
      metrics: [
        { id: 'state', label: 'State', value: 'Running', tone: 'good' },
        { id: 'ip', label: 'Public IP', value: '203.0.113.50 (Elastic)', tone: 'good' },
      ],
      flows: [
        { edge: 'web', kind: 'request' },
        { edge: 'disk', kind: 'request', delayMs: 700 },
        { edge: 'disk', kind: 'response', delayMs: 1700 },
        { edge: 'web', kind: 'response', delayMs: 2300 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'Amazon EC2 instance state changes', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html' },
    { title: 'Amazon Machine Images in Amazon EC2', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/AMIs.html' },
    { title: 'Amazon EC2 instance types', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-types.html' },
    { title: 'Root volumes for your Amazon EC2 instances', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/RootDeviceStorage.html' },
    { title: 'Amazon EC2 instance IP addressing', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-instance-addressing.html' },
    { title: 'Elastic IP addresses', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/elastic-ip-addresses-eip.html' },
    { title: 'Stop and start Amazon EC2 instances', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Stop_Start.html' },
    { title: 'Terminate Amazon EC2 instances', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/terminating-instances.html' },
    { title: 'Preserve data when an instance is terminated', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/preserving-volumes-on-termination.html' },
  ],
};

export default lesson;
