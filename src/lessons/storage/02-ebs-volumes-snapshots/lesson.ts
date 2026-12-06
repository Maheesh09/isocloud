/**
 * Storage lesson 2: EBS volumes and snapshots (block storage, one Availability Zone, persistence,
 * snapshots, delete on termination, restoring into another zone, automated backups).
 *
 * Verified against the Amazon EBS User Guide and the Amazon EC2 User Guide on 2026-12-06. Each AWS
 * statement below matches the page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The snapshot is drawn as an S3 block on the Region plate. EBS keeps snapshots in S3, in buckets
 *   you can't access directly; they don't show up in your own buckets.
 * - Attaching a volume to an instance is drawn as a path between the two blocks.
 * - Restoring is drawn as a response dot travelling from the snapshot to the new volume.
 * - The instances are drawn straight on their zones; their VPC and subnets are left out.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): a Region plate with two zone plates. Zone A holds the
 * first server and its volume (volume at the back); zone B holds the second server and, later, the
 * restored volume. Volumes sit at the back so the cross-zone path misses the zone labels.
 * The snapshot sits on the Region plate in front, between the two zones.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'storage',
  slug: 'ebs-volumes-snapshots',
  order: 2,
  title: 'EBS volumes and snapshots',
  summary: 'Your server’s disk is an EBS volume. See where it lives, what happens to it when the server goes, and how snapshots bring your data back.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What an EBS volume is, and why it lives in one Availability Zone',
    'Why a volume can outlive its instance, and when it doesn’t',
    'How snapshots back up a volume',
    'How to restore a snapshot into a new volume in another zone',
  ],

  scene: {
    nodes: [
      { id: 'region', kind: 'region', label: 'us-east-1', sublabel: 'Region', pos: [0, 0], size: [16.4, 9.6] },
      { id: 'aza', kind: 'az', label: 'us-east-1a', sublabel: 'Availability Zone', pos: [1.4, 1], size: [5.8, 5.4], parent: 'region' },
      { id: 'azb', kind: 'az', label: 'us-east-1b', sublabel: 'Availability Zone', pos: [9.2, 1], size: [5.8, 5.4], parent: 'region' },
      { id: 'ec2a', kind: 'ec2', label: 'Server A', sublabel: 'EC2', pos: [3.8, 5], parent: 'aza' },
      { id: 'vola', kind: 'ebs', label: 'Data volume', sublabel: 'EBS, 100 GiB', pos: [3.8, 2.4], parent: 'aza' },
      { id: 'ec2b', kind: 'ec2', label: 'Server B', sublabel: 'EC2', pos: [11.6, 5], parent: 'azb' },
      { id: 'volb', kind: 'ebs', label: 'Restored volume', sublabel: 'from snapshot', pos: [11.6, 2.4], parent: 'azb' },
      { id: 'snap', kind: 's3', label: 'Snapshot', sublabel: 'kept in S3 by EBS', pos: [8.3, 8.2], parent: 'region' },
    ],
    edges: [
      { id: 'disk', from: 'ec2a', to: 'vola' },
      { id: 'cross', from: 'vola', to: 'ec2b' },
      { id: 'snap', from: 'vola', to: 'snap' },
      { id: 'restore', from: 'volb', to: 'snap' },
      { id: 'diskb', from: 'ec2b', to: 'volb' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Where does a server keep its files?',
      badge: 'setup',
      text:
        'Server A runs your app, and the app saves its data to disk. On EC2, that disk is usually an **Amazon EBS volume**. ' +
        'In this lesson you’ll see where the volume lives, what happens to it when the server goes away, and how to get your data back if the worst happens.',
      metrics: [
        { id: 'data', label: 'Your data', value: 'On the volume', tone: 'good' },
        { id: 'backup', label: 'Backups', value: 'None' },
      ],
      nodes: { ec2a: 'highlight' },
    },
    {
      // ebs-volumes (durable block-level storage; use like a physical hard drive; single AZ by default)
      id: 'volume',
      title: 'A volume is a hard drive',
      badge: 'build',
      text:
        'An **EBS volume** is durable, **block-level storage** that you attach to an instance. Once it’s attached, the server uses it just like a **physical hard drive**. ' +
        'By default a volume keeps its data in **one Availability Zone**, here `us-east-1a`.',
      callout: { type: 'key-idea', text: 'S3 stores whole files you fetch over the network. EBS is a drive your server reads and writes block by block.' },
      nodes: { vola: 'highlight', aza: 'highlight' },
      flows: [
        { edge: 'disk', kind: 'request' },
        { edge: 'disk', kind: 'response', delayMs: 1200 },
      ],
    },
    {
      // ebs-volumes (persist independently), ebs-detaching-volume (detach doesn't affect data; attach to a different instance)
      id: 'persists',
      title: 'The drive outlives the server',
      badge: 'build',
      text:
        'A volume is a separate thing from the instance. EBS volumes **persist independently** from the running life of an instance. ' +
        'You can **detach** the volume from Server A, and the data on it isn’t affected. Then you can attach it to a **different instance**.',
      nodes: { ec2a: 'dim', vola: 'highlight' },
    },
    {
      // ebs-volumes, ebs-attaching-volume ("same Availability Zone only")
      id: 'same-zone',
      title: 'Same zone only',
      badge: 'problem',
      text:
        'You launch **Server B** in another zone, `us-east-1b`, and try to attach the data volume to it. It doesn’t work. ' +
        'You can only attach a volume to instances in the **same Availability Zone**. Your volume lives in `us-east-1a`, so it stays there.',
      callout: { type: 'watch-out', text: 'A volume is tied to its zone. To move the data to another zone, you need a snapshot. That’s next.' },
      show: ['ec2b'],
      nodes: { ec2b: 'highlight', vola: 'highlight' },
      flows: [{ edge: 'cross', kind: 'blocked' }],
    },
    {
      // ebs-snapshots (point-in-time copies; incremental; stored in S3 buckets you can't access), how_snapshots_work (first is full)
      id: 'snapshot',
      title: 'A snapshot is a backup',
      badge: 'build',
      text:
        'You take a **snapshot** of the volume: a **point-in-time copy** of its data. EBS keeps snapshots in Amazon S3, in buckets you can’t access directly. ' +
        'The first snapshot of a volume is a **full** copy. After that, snapshots are **incremental**: each one only saves the blocks that changed since the last.',
      metrics: [
        { id: 'data', label: 'Your data', value: 'On the volume', tone: 'good' },
        { id: 'backup', label: 'Backups', value: '1 snapshot', tone: 'good' },
      ],
      show: ['snap'],
      nodes: { snap: 'highlight', vola: 'highlight' },
      flows: [{ edge: 'snap', kind: 'event', count: 2 }],
    },
    {
      // preserving-volumes-on-termination (default set by the AMI; root volume at launch: Delete)
      id: 'break-it',
      title: 'Break it: terminate the server',
      badge: 'break',
      text:
        'Server A is old, so you **terminate** it. But this volume was created when you launched the server, as its **root volume**. ' +
        'Each volume has a **delete on termination** setting, and for a root volume made at launch it’s usually on: the AMI sets it. ' +
        'So the volume is deleted with the server. Without a snapshot, the data would be gone for good.',
      metrics: [
        { id: 'data', label: 'Your data', value: 'Volume deleted', tone: 'bad' },
        { id: 'backup', label: 'Backups', value: '1 snapshot', tone: 'good' },
      ],
      nodes: { ec2a: 'failed', vola: 'failed', snap: 'highlight' },
    },
    {
      // ebs-snapshots (replicated across all AZs; restore volumes in any AZ in the Region), ebs-restoring-volume
      id: 'fix-it',
      title: 'Fix it: restore the snapshot',
      badge: 'fix',
      text:
        'You create a **new volume from the snapshot**. Snapshot data is copied across **all Availability Zones** in the Region, so you can restore it into **any zone**. ' +
        'You pick `us-east-1b`, and attach the new volume to Server B. Your data is back, in the other zone.',
      metrics: [
        { id: 'data', label: 'Your data', value: 'Restored', tone: 'good' },
        { id: 'backup', label: 'Backups', value: '1 snapshot', tone: 'good' },
      ],
      show: ['volb'],
      nodes: { ec2a: 'hidden', vola: 'hidden', volb: 'highlight', ec2b: 'highlight' },
      flows: [
        { edge: 'restore', kind: 'response', count: 2 },
        { edge: 'diskb', kind: 'request', delayMs: 1600 },
        { edge: 'diskb', kind: 'response', delayMs: 2800 },
      ],
    },
    {
      // preserving-volumes-on-termination (change DeleteOnTermination; data volumes attached after launch: Preserve)
      id: 'keep',
      title: 'Choose what survives',
      badge: 'fix',
      text:
        'You can change a volume’s **delete on termination** setting, so it’s kept when its instance is terminated. ' +
        'Data volumes you attach **after** launch are kept by default. ' +
        'Even so, don’t count on that alone. A volume can still be deleted by mistake, and a snapshot is a copy that survives it.',
      callout: { type: 'try-it', text: 'Before you terminate an instance, check which of its volumes will be deleted with it.' },
      nodes: { ec2a: 'hidden', vola: 'hidden', volb: 'highlight' },
    },
    {
      // snapshot-lifecycle (automate creation, retention and deletion; regular schedule), ebs-snapshots (pricing; deleting a snapshot)
      id: 'automate',
      title: 'Backups on a schedule',
      badge: 'fix',
      text:
        'Taking snapshots by hand is easy to forget. **Amazon Data Lifecycle Manager** can create snapshots on a **regular schedule**, keep them for as long as you choose, and delete old ones. ' +
        'Snapshots are charged by the **amount of data stored**, and because they’re incremental, each new one usually adds only the changes.',
      metrics: [
        { id: 'data', label: 'Your data', value: 'Restored', tone: 'good' },
        { id: 'backup', label: 'Backups', value: 'Every day', tone: 'good' },
      ],
      nodes: { ec2a: 'hidden', vola: 'hidden', snap: 'highlight' },
      flows: [{ edge: 'restore', kind: 'response', count: 3 }],
    },
    {
      // all sources
      id: 'recap',
      title: 'EBS, recapped',
      badge: 'recap',
      text:
        'An **EBS volume** is a durable drive for an EC2 instance. It lives in **one Availability Zone** and attaches only to instances in that zone. ' +
        'It can outlive its instance, unless **delete on termination** is on, as it usually is for a root volume. ' +
        '**Snapshots** are incremental point-in-time backups, and you can restore one into a new volume in **any zone** of the Region.',
      callout: { type: 'try-it', text: 'Go back to step 6 and imagine it without step 5. That’s why backups get scheduled.' },
      nodes: { ec2a: 'hidden', vola: 'hidden' },
      flows: [
        { edge: 'diskb', kind: 'request' },
        { edge: 'diskb', kind: 'response', delayMs: 1200 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'Amazon EBS volumes', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volumes.html' },
    { title: 'Attach an Amazon EBS volume to an Amazon EC2 instance', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html' },
    { title: 'Detach an Amazon EBS volume from an Amazon EC2 instance', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-detaching-volume.html' },
    { title: 'Amazon EBS snapshots', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-snapshots.html' },
    { title: 'How Amazon EBS snapshots work', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/how_snapshots_work.html' },
    { title: 'Replace an Amazon EBS volume using a snapshot', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-restoring-volume.html' },
    { title: 'Preserve data when an instance is terminated', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/preserving-volumes-on-termination.html' },
    { title: 'Automate backups with Amazon Data Lifecycle Manager', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/snapshot-lifecycle.html' },
  ],
};

export default lesson;
