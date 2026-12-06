/**
 * Cloud basics lesson 2: The shared responsibility model.
 *
 * Verified on 2026-12-06 against the security chapters of the Amazon EC2 and Amazon S3 user guides
 * (shared responsibility) and the S3 Block Public Access page. Each AWS statement below matches the page noted next to it in
 * `sources`. Re-verify if you change any claim. Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - "Anyone on the internet" is drawn as one stranger block.
 * - The S3 bucket is drawn on the Region plate, outside your VPC (S3 is not inside your VPC).
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): a Region plate. At the back, a VPC with your EC2 instance
 * and its security group; in front, an S3 bucket. The stranger stands to the right, between the two
 * rows, so each of its paths runs cleanly to its target.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'cloud-basics',
  slug: 'shared-responsibility',
  order: 2,
  title: 'Who secures what?',
  summary: 'AWS secures the cloud. You secure what you put in it. See where the line falls, and what happens when you miss your part.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What “security of the cloud” and “security in the cloud” mean',
    'What you look after on an EC2 instance',
    'How your job changes with a service like S3',
    'Why a wrong setting is your problem, not AWS’s',
  ],

  scene: {
    nodes: [
      { id: 'region', kind: 'region', label: 'AWS Region', sublabel: 'run by AWS', pos: [0, 0], size: [11.4, 6.6] },
      { id: 'vpc', kind: 'vpc', label: 'Your VPC', sublabel: '10.0.0.0/16', pos: [1.2, 0.6], size: [6.6, 2.4], parent: 'region' },
      { id: 'ec2', kind: 'ec2', label: 'Your EC2 instance', sublabel: 'your OS, your app', pos: [3.3, 1.6], parent: 'vpc' },
      { id: 'sg', kind: 'sg', label: 'Security group', sublabel: 'your rules', pos: [6, 1.6], parent: 'vpc' },
      { id: 's3', kind: 's3', label: 'Your S3 bucket', sublabel: 'your data', pos: [3.3, 4.8], parent: 'region' },
      { id: 'stranger', kind: 'user', label: 'Stranger', sublabel: 'anyone online', pos: [15, 3.4] },
    ],
    edges: [
      { id: 'ssh', from: 'stranger', to: 'ec2', via: ['sg'] },
      { id: 'read', from: 'stranger', to: 's3' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Whose job is security?',
      badge: 'setup',
      text:
        'You run an app on an EC2 instance and keep files in an S3 bucket. Who keeps all this safe: you, or AWS? ' +
        'The answer is **both**. AWS calls it the **shared responsibility model**. Each side has its own part, and the line between them depends on the service.',
      callout: { type: 'key-idea', text: 'Learn the line, and you’ll know which problems are yours to fix.' },
      metrics: [
        { id: 'server', label: 'Server exposed', value: 'No', tone: 'good' },
        { id: 'data', label: 'Bucket public', value: 'No', tone: 'good' },
      ],
    },
    {
      // ec2-security, s3 security
      id: 'of-the-cloud',
      title: 'AWS: security OF the cloud',
      badge: 'build',
      text:
        'AWS is responsible for **security of the cloud**. That means protecting the **infrastructure** that runs AWS services in the AWS Cloud. ' +
        'That infrastructure is AWS’s to run and protect. You never touch it, and you don’t have to.',
      nodes: { region: 'highlight' },
    },
    {
      // s3 security ("determined by the AWS service that you use")
      id: 'in-the-cloud',
      title: 'You: security IN the cloud',
      badge: 'build',
      text:
        'You are responsible for **security in the cloud**: the things you build and put on top of AWS. ' +
        'Exactly what that covers depends on the **AWS service** you use.',
      nodes: { vpc: 'highlight', ec2: 'highlight', sg: 'highlight', s3: 'highlight' },
    },
    {
      // ec2-security
      id: 'ec2',
      title: 'On EC2, a lot is yours',
      badge: 'build',
      text:
        'With an **EC2 instance**, you get a server and you run it. You manage the **guest operating system** and the software on it, including **updates and security patches**. ' +
        'You also control who can reach your instances over the network, by configuring your VPC and **security groups**.',
      callout: { type: 'watch-out', text: 'AWS won’t patch your instance’s operating system for you. If you don’t update it, nobody does.' },
      nodes: { ec2: 'highlight', sg: 'highlight' },
    },
    {
      // ec2-security (network access is the customer's)
      id: 'break-it',
      title: 'Break it: a door left open',
      badge: 'break',
      text:
        'To log in quickly, you add a security group rule that lets in SSH (port `22`) from `0.0.0.0/0`, meaning **anyone**. And you haven’t installed updates in months. ' +
        'Now any stranger on the internet can reach your server and try to break in. ' +
        'AWS kept its part safe. This gap is on your side of the line.',
      metrics: [
        { id: 'server', label: 'Server exposed', value: 'Yes', tone: 'bad' },
        { id: 'data', label: 'Bucket public', value: 'No', tone: 'good' },
      ],
      nodes: { ec2: 'failed', stranger: 'highlight' },
      flows: [{ edge: 'ssh', kind: 'request', count: 3 }],
    },
    {
      // ec2-security
      id: 'fix-it',
      title: 'Fix it: your settings, your fix',
      badge: 'fix',
      text:
        'You change the rule so SSH is only allowed from **your own IP address**, and you install the latest operating system updates. ' +
        'The stranger’s attempts now stop at the security group.',
      callout: { type: 'key-idea', text: 'Only open what you need, only to who needs it. You saw how security group rules work in the Networking module.' },
      metrics: [
        { id: 'server', label: 'Server exposed', value: 'No', tone: 'good' },
        { id: 'data', label: 'Bucket public', value: 'No', tone: 'good' },
      ],
      nodes: { sg: 'highlight' },
      flows: [{ edge: 'ssh', kind: 'blocked', stopAt: 'sg', count: 2 }],
    },
    {
      // s3 security
      id: 's3',
      title: 'On S3, less is yours',
      badge: 'build',
      text:
        '**S3** works differently. There’s no instance for you to run: you store files and fetch them. So your list is different. ' +
        'You manage **your data**, including who owns it and whether it’s **encrypted**, and you manage **who can access it**, using IAM and the bucket’s settings.',
      nodes: { s3: 'highlight' },
    },
    {
      // access-control-block-public-access
      id: 'break-it-2',
      title: 'Break it: a public bucket',
      badge: 'break',
      text:
        'New buckets **don’t allow public access** by default, and S3’s **Block Public Access** settings help keep it that way. ' +
        'But a teammate wants to share one file quickly. They turn Block Public Access off and add a rule letting anyone read the bucket. ' +
        'Now a stranger can download **everything** in it.',
      metrics: [
        { id: 'server', label: 'Server exposed', value: 'No', tone: 'good' },
        { id: 'data', label: 'Bucket public', value: 'Yes', tone: 'bad' },
      ],
      nodes: { s3: 'failed', stranger: 'highlight' },
      flows: [
        { edge: 'read', kind: 'request' },
        { edge: 'read', kind: 'response', delayMs: 1400, count: 3 },
      ],
    },
    {
      // access-control-block-public-access ("turn on all four settings for each bucket")
      id: 'fix-it-2',
      title: 'Fix it: block public access',
      badge: 'fix',
      text:
        'You remove the public rule and turn **Block Public Access** back on. AWS recommends turning on **all four** of its settings for each bucket. ' +
        'The stranger’s request is now turned away. If one file really must be shared, there are safer ways than making the whole bucket public.',
      metrics: [
        { id: 'server', label: 'Server exposed', value: 'No', tone: 'good' },
        { id: 'data', label: 'Bucket public', value: 'No', tone: 'good' },
      ],
      nodes: { s3: 'highlight' },
      flows: [{ edge: 'read', kind: 'blocked', stopAt: 's3' }],
    },
    {
      // all sources
      id: 'recap',
      title: 'Where the line falls',
      badge: 'recap',
      text:
        '**AWS** secures the cloud itself: the infrastructure that runs its services. **You** secure what you put in it, and what that means depends on the service. ' +
        'On **EC2** it’s a lot: the operating system and its patches, your software, and your security groups. ' +
        'On **S3** your data, its encryption and who can reach it are yours.',
      callout: { type: 'try-it', text: 'Next time you create something in AWS, ask: which settings here are mine to get right?' },
      flows: [
        { edge: 'ssh', kind: 'blocked', stopAt: 'sg' },
        { edge: 'read', kind: 'blocked', stopAt: 's3', delayMs: 500 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'Security in Amazon EC2', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-security.html' },
    { title: 'Security in Amazon S3', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/security.html' },
    { title: 'Blocking public access to your Amazon S3 storage', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html' },
  ],
};

export default lesson;
