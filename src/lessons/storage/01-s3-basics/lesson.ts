/**
 * Storage lesson 1: S3 basics (buckets, objects and keys, durability, versioning and delete markers).
 *
 * Verified against the Amazon S3 User Guide on 2026-12-06. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The bucket is one block; the objects inside it are described in the text and the metrics.
 * - The cleanup job is drawn as an EC2 instance outside any VPC; where it runs doesn't matter here.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): a Region plate holding the bucket. You stand to the
 * right on the bucket's row; the nightly cleanup job sits in front, below the Region.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'storage',
  slug: 's3-basics',
  order: 1,
  title: 'S3: buckets, objects and versions',
  summary: 'Store files in Amazon S3, see how buckets and keys work, and learn how versioning saves you when a file gets deleted by mistake.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What buckets, objects and keys are',
    'Why S3 “folders” are really just key prefixes',
    'What S3’s durability does and doesn’t protect you from',
    'How versioning and delete markers let you undo a delete',
  ],

  scene: {
    nodes: [
      { id: 'region', kind: 'region', label: 'us-east-1', sublabel: 'Region', pos: [0, 0], size: [8, 6] },
      { id: 's3', kind: 's3', label: 'my-app-reports', sublabel: 'S3 bucket', pos: [4, 3], parent: 'region' },
      { id: 'you', kind: 'user', label: 'You', sublabel: 'upload and read', pos: [12, 3] },
      { id: 'job', kind: 'ec2', label: 'Cleanup job', sublabel: 'runs every night', pos: [12, 8] },
    ],
    edges: [
      { id: 'up', from: 'you', to: 's3' },
      { id: 'clean', from: 'job', to: 's3' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Files that need a home',
      badge: 'setup',
      text:
        'Your app makes a monthly report, `report.pdf`, and you need somewhere safe to keep files like it. ' +
        'A server’s disk fills up and can fail. **Amazon S3** is AWS’s storage service for exactly this: you put files in, and get them back whenever you need them.',
      callout: { type: 'key-idea', text: 'S3 isn’t a disk you attach to a server. You send it files over the network, and ask for them back the same way.' },
      metrics: [
        { id: 'file', label: 'report.pdf', value: 'Not stored yet' },
        { id: 'versions', label: 'Versions kept', value: '0' },
      ],
    },
    {
      // Welcome (bucket name and Region; can't change either), bucketnamingrules (unique across accounts and Regions)
      id: 'bucket',
      title: 'First, a bucket',
      badge: 'build',
      text:
        'S3 keeps data inside **buckets**. To make one, you choose a **name** and an **AWS Region**. ' +
        'By default the name must be **unique across all AWS accounts** in all Regions, so `my-app-reports` might already be taken by someone else. ' +
        'Once the bucket exists, you can’t change its name or its Region.',
      callout: { type: 'try-it', text: 'Pick the Region closest to the people and apps that use the files.' },
      show: ['s3'],
      nodes: { s3: 'highlight' },
    },
    {
      // Welcome (object = file + metadata, key), Welcome (strong read-after-write consistency)
      id: 'objects',
      title: 'Objects and keys',
      badge: 'build',
      text:
        'You upload `report.pdf`. In S3, each file is an **object**: the file plus some **metadata** that describes it. ' +
        'Every object has a **key**, its unique name inside the bucket. Here the key is `report.pdf`. ' +
        'S3 has **strong read-after-write consistency**: as soon as your upload succeeds, anyone who reads the key gets the new file.',
      metrics: [
        { id: 'file', label: 'report.pdf', value: 'Stored', tone: 'good' },
        { id: 'versions', label: 'Versions kept', value: '1' },
      ],
      nodes: { s3: 'highlight' },
      flows: [
        { edge: 'up', kind: 'request' },
        { edge: 'up', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // object-keys (flat structure; prefixes and delimiters, as the console does)
      id: 'keys',
      title: 'Folders that aren’t folders',
      badge: 'build',
      text:
        'In the S3 console you’ll see folders, like `2026/` holding `2026/march.pdf`. But S3 itself has a **flat structure**: a bucket just holds objects. ' +
        '`2026/march.pdf` is one key with a **prefix**, `2026/`, and the console shows that prefix as a folder to make browsing easier.',
      callout: { type: 'key-idea', text: 'Name keys with prefixes like `reports/2026/` to keep things organised. Later lessons use prefixes to apply rules to groups of objects.' },
      flows: [{ edge: 'up', kind: 'request', count: 2 }],
    },
    {
      // DataDurability (S3 Standard: 11 nines; at least three AZs), Versioning (unintended user actions)
      id: 'durability',
      title: 'Very hard to lose, easy to delete',
      badge: 'problem',
      text:
        'S3 Standard is designed for **99.999999999%** durability (“eleven nines”). It stores your objects on multiple devices across at least **three Availability Zones** in the Region. ' +
        'So a broken disk, or even a whole zone going down, won’t lose your file. ' +
        'But S3 does what it’s told. If someone asks it to **delete** a file, it deletes it.',
      callout: { type: 'watch-out', text: 'Durability protects your data from hardware failures, not from people and programs making mistakes.' },
      nodes: { s3: 'highlight' },
    },
    {
      // Versioning (unversioned is the default)
      id: 'break-it',
      title: 'Break it: the cleanup job',
      badge: 'break',
      text:
        'A teammate writes a nightly **cleanup job** to delete old temporary files. It has a bug, and it deletes `report.pdf` too. ' +
        'Buckets are **unversioned** by default, so there’s no older copy in S3. The report is **gone**.',
      metrics: [
        { id: 'file', label: 'report.pdf', value: 'Gone', tone: 'bad' },
        { id: 'versions', label: 'Versions kept', value: '0', tone: 'bad' },
      ],
      show: ['job'],
      nodes: { job: 'highlight', s3: 'failed' },
      flows: [{ edge: 'clean', kind: 'request', count: 2 }],
    },
    {
      // Versioning (keeps multiple variants; overwrite creates a new version; can only suspend), upload-objects
      id: 'versioning',
      title: 'Fix it: turn on versioning',
      badge: 'fix',
      text:
        'Luckily you have a copy on your laptop. You upload it again, and this time you **enable versioning** on the bucket. ' +
        'Versioning keeps **every version** of an object in the same bucket. If you upload a new `report.pdf`, S3 adds a **new version** and keeps the old one. ' +
        'Once versioning is on, you can **suspend** it later, but the bucket can never go back to being unversioned.',
      metrics: [
        { id: 'file', label: 'report.pdf', value: 'Stored', tone: 'good' },
        { id: 'versions', label: 'Versions kept', value: '2', tone: 'good' },
      ],
      nodes: { s3: 'highlight' },
      flows: [
        { edge: 'up', kind: 'request' },
        { edge: 'up', kind: 'request', delayMs: 1200 },
      ],
    },
    {
      // Versioning (delete inserts a delete marker), DeleteMarker (current version; GET without versionId is 404), ManagingDelMarkers (undelete)
      id: 'undelete',
      title: 'The bug strikes again',
      badge: 'fix',
      text:
        'The next night the cleanup job deletes `report.pdf` again. With versioning on, S3 **doesn’t remove** anything. It adds a **delete marker**, which becomes the current version. ' +
        'Asking for `report.pdf` now returns **404 Not Found**, so the file looks gone. But every older version is still there. ' +
        'To undelete it, you **delete the delete marker**, and the report is back.',
      callout: { type: 'key-idea', text: 'To delete a version for good, you have to name its **version ID**. A plain delete only hides the file.' },
      metrics: [
        { id: 'file', label: 'report.pdf', value: 'Back', tone: 'good' },
        { id: 'versions', label: 'Versions kept', value: '2', tone: 'good' },
      ],
      nodes: { job: 'highlight', s3: 'highlight' },
      flows: [
        { edge: 'clean', kind: 'request' },
        { edge: 'up', kind: 'request', delayMs: 1300 },
        { edge: 'up', kind: 'response', delayMs: 2700 },
      ],
    },
    {
      // Versioning (each version is the entire object; charged for each)
      id: 'cost',
      title: 'Every version takes space',
      badge: 'build',
      text:
        'Each version is the **whole object**, not just the changes. If you keep three versions of a file, you pay for **three objects**. ' +
        'In a busy bucket, old versions can pile up quietly. Fix the cleanup job’s bug too, so it stops making delete markers you have to clean up.',
      callout: { type: 'try-it', text: 'In the storage classes lesson, you’ll see a rule that deletes old versions automatically after a while.' },
      metrics: [
        { id: 'file', label: 'report.pdf', value: 'Stored', tone: 'good' },
        { id: 'versions', label: 'Versions kept', value: '3', tone: 'warn' },
      ],
      nodes: { s3: 'highlight', job: 'dim' },
    },
    {
      // all sources
      id: 'recap',
      title: 'S3 basics, recapped',
      badge: 'recap',
      text:
        'S3 stores **objects** (a file plus metadata) in **buckets**, each with a unique name in a Region you choose. Every object has a **key**, and “folders” are just key **prefixes**. ' +
        'S3 Standard is built to not lose data to hardware failures, but a delete is a delete. ' +
        'Turn on **versioning** for data that matters: overwrites keep the old version, and a delete only adds a **delete marker** you can remove.',
      callout: { type: 'try-it', text: 'Go back to step 6, then jump to step 8. Same bug, very different morning.' },
      nodes: { job: 'dim' },
      flows: [
        { edge: 'up', kind: 'request' },
        { edge: 'up', kind: 'response', delayMs: 1600 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'What is Amazon S3?', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html' },
    { title: 'General purpose bucket naming rules', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucketnamingrules.html' },
    { title: 'Naming Amazon S3 objects', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-keys.html' },
    { title: 'Data protection in Amazon S3', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/DataDurability.html' },
    { title: 'Retaining multiple versions of objects with S3 Versioning', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html' },
    { title: 'Uploading objects', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/upload-objects.html' },
    { title: 'Working with delete markers', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/DeleteMarker.html' },
    { title: 'Managing delete markers', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/ManagingDelMarkers.html' },
    { title: 'Deleting object versions from a versioning-enabled bucket', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/DeletingObjectVersions.html' },
  ],
};

export default lesson;
