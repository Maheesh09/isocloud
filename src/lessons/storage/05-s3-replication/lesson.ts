/**
 * Storage lesson 5: S3 replication (Cross-Region Replication, live replication, versioning on both
 * buckets, the IAM role S3 assumes, existing objects not copied by live replication, Batch Replication,
 * delete markers and version deletes).
 *
 * Verified against the Amazon S3 User Guide on 2026-12-23. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Deliberately NOT claimed (the docs pages read don't say it clearly): how long live replication takes
 * without S3 RTC, and the exact S3 RTC percentage (the replication overview page says 99.99 percent in
 * one place and 99.9 percent in another). Step 5 only says S3 RTC replicates new objects within
 * 15 minutes, backed by a service-level agreement, and calls it "nearly all".
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Replication is drawn as an event dot from the source bucket to the destination bucket, passing
 *   the IAM role. The role isn't on a network path: it's the identity S3 assumes to do the copying.
 * - Step 8 describes the default for current replication rules (the ones with a `Filter` element). The
 *   "What does Amazon S3 replicate?" page says older V1 configurations, without a `Filter`, do replicate
 *   delete markers from user actions. The lesson leaves V1 out.
 * - In step 7 the Batch Replication job's copies are drawn on the same path, past the replication role.
 *   The Batch Operations job actually runs with an IAM role you choose for the job, which needs its own
 *   permissions for the underlying Batch Replication operation.
 * - The role is drawn between the two Region plates; it belongs to the account, not to either bucket.
 * - The photo app is drawn as an EC2 instance outside any VPC; where it runs doesn't matter here.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 3) from the source bucket in us-east-1 through
 * the replication role to the destination bucket in eu-west-1. The photo app sits in front of the
 * source bucket (gy 8.5).
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'storage',
  slug: 's3-replication',
  order: 5,
  title: 'S3 replication: a copy in another Region',
  summary: 'Keep a copy of your bucket in another Region automatically. See what replication needs, why old files get left behind, and what happens when something is deleted.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What Cross-Region Replication does, and why teams use it',
    'Why both buckets need versioning, and what the replication role is for',
    'Why files that were already there don’t get copied, and how Batch Replication fixes that',
    'What happens to the copy when someone deletes a file',
  ],

  scene: {
    nodes: [
      { id: 'us', kind: 'region', label: 'us-east-1', sublabel: 'Region', pos: [0, 0], size: [8, 6] },
      { id: 'src', kind: 's3', label: 'photos-us', sublabel: 'source bucket', pos: [4, 3], parent: 'us' },
      { id: 'role', kind: 'iam-role', label: 'Replication role', sublabel: 'assumed by S3', pos: [10.6, 3] },
      { id: 'eu', kind: 'region', label: 'eu-west-1', sublabel: 'Region', pos: [15, 0], size: [8, 6] },
      { id: 'dst', kind: 's3', label: 'photos-eu', sublabel: 'destination bucket', pos: [19, 3], parent: 'eu' },
      { id: 'app', kind: 'ec2', label: 'Photo app', sublabel: 'uploads photos', pos: [4, 8.5] },
    ],
    edges: [
      { id: 'up', from: 'app', to: 'src' },
      { id: 'rep', from: 'src', to: 'dst', via: ['role'] },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'One bucket, one Region',
      badge: 'setup',
      text:
        'Your photo app uploads every picture to an S3 bucket called `photos-us`, in the `us-east-1` Region. ' +
        'Now the company wants a second copy far away, in Europe, to meet a compliance rule. European users would like faster access too. ' +
        'Copying files by hand every night would be slow and easy to forget. Let’s have S3 do it.',
      metrics: [
        { id: 'new', label: 'New photos in Europe', value: 'No', tone: 'bad' },
        { id: 'old', label: 'Old photos in Europe', value: 'No', tone: 'bad' },
      ],
      nodes: { src: 'highlight' },
      flows: [{ edge: 'up', kind: 'request', count: 2 }],
    },
    {
      // replication (automatic, asynchronous copying; CRR different Regions; SRR same Region; When to use CRR: compliance, minimize latency; replicas retain metadata such as creation times and version IDs)
      id: 'replication',
      title: 'Replication copies for you',
      badge: 'build',
      text:
        '**Replication** is automatic, **asynchronous** copying of objects from one bucket to another. ' +
        'When the buckets are in different Regions, it’s called **Cross-Region Replication** (CRR). In the same Region, it’s **Same-Region Replication** (SRR). ' +
        'You create a second bucket, `photos-eu`, in `eu-west-1`. Each copy, called a **replica**, keeps the original’s metadata, such as its creation time and version ID.',
      callout: { type: 'key-idea', text: 'AWS lists meeting compliance rules and cutting latency for users far away as two reasons to use CRR.' },
      show: ['eu', 'dst'],
      nodes: { dst: 'highlight' },
    },
    {
      // replication-requirements (versioning on both; configuration requires versioning; error if you disable versioning on the source; disable on destination: replication fails, status FAILED)
      id: 'versioning',
      title: 'Versioning on both buckets',
      badge: 'build',
      text:
        'Before S3 will replicate anything, **both** the source and the destination bucket must have **versioning** turned on. ' +
        'So you turn it on for `photos-us` and `photos-eu`. ' +
        'Once replication is running, S3 won’t let you stop versioning on the source. It returns an error until you remove replication from the bucket.',
      callout: {
        type: 'watch-out',
        text: 'If someone stops versioning on the **destination**, replication fails, and the source objects get the replication status `FAILED`.',
      },
      nodes: { src: 'highlight', dst: 'highlight' },
    },
    {
      // replication-how-setup (configuration on the source: destination buckets, which objects (all, prefix, tags), IAM role S3 assumes), setting-repl-config-perm-overview (trust policy s3.amazonaws.com; GetObjectVersionForReplication; ReplicateObject, ReplicateDelete; console creates the role)
      id: 'role',
      title: 'A role S3 can use',
      badge: 'build',
      text:
        'Now you add a **replication configuration** to the source bucket. It names the destination bucket, which objects to copy (all, or those with a certain prefix or tags), and an **IAM role**. ' +
        'S3 **assumes** this role to copy objects for you. Its trust policy lets `s3.amazonaws.com` assume it. Its permissions let S3 read versions from the source (`s3:GetObjectVersionForReplication`) and write them to the destination (`s3:ReplicateObject`).',
      callout: { type: 'try-it', text: 'If you set up replication in the S3 console, it can create this role and its policies for you.' },
      show: ['role'],
      nodes: { role: 'highlight' },
    },
    {
      // replication (live replication: new and updated objects as they are written; asynchronous; S3 RTC within 15 minutes, SLA)
      id: 'live',
      title: 'New photos copy over',
      badge: 'build',
      text:
        'The app uploads `beach.jpg`. S3 stores it in `photos-us`, and soon after, a replica appears in `photos-eu`. ' +
        'This is **live replication**: new and updated objects are copied as they are written to the source bucket. ' +
        'Because it’s asynchronous, the copy arrives a little after the upload, not at the same moment.',
      callout: {
        type: 'key-idea',
        text: 'Need a predictable time? **S3 Replication Time Control** (S3 RTC) replicates nearly all new objects within 15 minutes, backed by a service-level agreement.',
      },
      metrics: [
        { id: 'new', label: 'New photos in Europe', value: 'Yes', tone: 'good' },
        { id: 'old', label: 'Old photos in Europe', value: 'Not checked' },
      ],
      nodes: { dst: 'highlight' },
      flows: [
        { edge: 'up', kind: 'request' },
        { edge: 'rep', kind: 'event', delayMs: 1400 },
      ],
    },
    {
      // replication ("Live replication doesn't replicate any objects that existed in the bucket before you set up replication"), replication-what-is-isnot-replicated (objects created after you add a replication configuration)
      id: 'break-it',
      title: 'Break it: the old photos are missing',
      badge: 'break',
      text:
        'A month later, the team runs a drill and opens `photos-eu`. The new photos are there. But the 10,000 photos uploaded **before** replication was set up are not. ' +
        'Live replication only copies objects created after you add the replication configuration. It **doesn’t** copy objects that were already in the bucket. ' +
        'If the US copy were lost, those old photos would be gone.',
      callout: { type: 'watch-out', text: 'Turning on replication doesn’t back up what you already have. Check the destination, don’t assume.' },
      metrics: [
        { id: 'new', label: 'New photos in Europe', value: 'Yes', tone: 'good' },
        { id: 'old', label: 'Old photos in Europe', value: 'None', tone: 'bad' },
      ],
      nodes: { src: 'highlight', dst: 'highlight' },
      flows: [
        { edge: 'up', kind: 'request' },
        { edge: 'rep', kind: 'event', delayMs: 1400 },
      ],
    },
    {
      // s3-batch-replication-batch (on demand; existing objects, previously replicated, failed; Batch Operations job; one-time job when creating the first rule or adding a destination in the console; source needs a replication configuration; manifest generated by S3)
      id: 'batch',
      title: 'Fix it: Batch Replication',
      badge: 'fix',
      text:
        '**S3 Batch Replication** copies existing objects **on demand**. It runs as an S3 Batch Operations job, using a list of objects (a manifest) that S3 can make for you. ' +
        'It also copies objects that **failed** to replicate before. The source bucket must already have a replication configuration. ' +
        'You run one job, and the 10,000 old photos are copied to `photos-eu`. From now on, live replication handles the new ones.',
      callout: { type: 'try-it', text: 'When you create the first replication rule in the S3 console, it offers to run a one-time Batch Replication job for existing objects.' },
      metrics: [
        { id: 'new', label: 'New photos in Europe', value: 'Yes', tone: 'good' },
        { id: 'old', label: 'Old photos in Europe', value: 'Yes', tone: 'good' },
      ],
      nodes: { dst: 'highlight' },
      flows: [{ edge: 'rep', kind: 'event', count: 3 }],
    },
    {
      // delete-marker-replication (default: delete marker in the source only; protects destination from accidental or malicious deletions; delete marker replication; not for tag-based rules), replication-what-is-isnot-replicated (delete with a version ID is not replicated)
      id: 'deletes',
      title: 'What happens when a photo is deleted',
      badge: 'build',
      text:
        'Someone deletes `beach.jpg` from `photos-us`. With versioning on, S3 adds a **delete marker**. By default, S3 adds it **in the source bucket only**, so the copy in `photos-eu` stays. ' +
        'AWS says this helps protect the destination from accidental or malicious deletions. If you want deletes mirrored, turn on **delete marker replication** (not available for tag-based rules). ' +
        'And deleting a specific **version** in the source isn’t replicated at all.',
      callout: { type: 'key-idea', text: 'By default, a delete in the source leaves the replica alone. A bad overwrite still gets copied, though: live replication copies updated objects too.' },
      metrics: [
        { id: 'new', label: 'beach.jpg in us-east-1', value: 'Hidden by a delete marker', tone: 'warn' },
        { id: 'old', label: 'beach.jpg in eu-west-1', value: 'Still there', tone: 'good' },
      ],
      nodes: { app: 'highlight', dst: 'highlight' },
      flows: [{ edge: 'up', kind: 'request' }],
    },
    {
      // all sources
      id: 'recap',
      title: 'S3 replication, recapped',
      badge: 'recap',
      text:
        '**Cross-Region Replication** copies objects to a bucket in another Region, automatically and asynchronously. ' +
        'It needs **versioning** on both buckets and an **IAM role** that S3 assumes to do the copying. ' +
        'Live replication copies only **new** objects, so use **Batch Replication** for the ones already there. ' +
        'By default, delete markers stay in the source bucket, and deleting a specific version isn’t replicated.',
      callout: { type: 'try-it', text: 'Go back to step 6, then jump to step 7. Same bucket, same drill, nothing left behind.' },
      metrics: [
        { id: 'new', label: 'New photos in Europe', value: 'Yes', tone: 'good' },
        { id: 'old', label: 'Old photos in Europe', value: 'Yes', tone: 'good' },
      ],
      flows: [
        { edge: 'up', kind: 'request' },
        { edge: 'rep', kind: 'event', delayMs: 1400 },
      ],
    },
  ],

  // All read and checked on 2026-12-23.
  sources: [
    { title: 'Replicating objects within and across Regions', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html' },
    { title: 'Requirements and considerations for replication', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-requirements.html' },
    { title: 'What does Amazon S3 replicate?', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-what-is-isnot-replicated.html' },
    { title: 'Setting up live replication overview', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-how-setup.html' },
    { title: 'Setting up permissions for live replication', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/setting-repl-config-perm-overview.html' },
    { title: 'Replicating existing objects with Batch Replication', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-batch-replication-batch.html' },
    { title: 'Replicating delete markers between buckets', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/delete-marker-replication.html' },
  ],
};

export default lesson;
