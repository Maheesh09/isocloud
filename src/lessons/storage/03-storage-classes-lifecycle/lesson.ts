/**
 * Storage lesson 3: S3 storage classes and lifecycle rules (Standard, Standard-IA, the Glacier
 * classes, lifecycle transitions and expiration, restoring archived objects, Intelligent-Tiering,
 * minimum storage durations).
 *
 * Verified against the Amazon S3 User Guide on 2026-12-06. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Each storage class is drawn as its own S3 block. In S3, the storage class is a setting on each
 *   object, and objects in different classes can sit in the same bucket.
 * - A lifecycle transition is drawn as an event moving from one class to the next.
 * - The app is drawn as an EC2 instance outside any VPC; where it runs doesn't matter here.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 2) from the app through the classes, from
 * most used to least used. Intelligent-Tiering (shown in step 8) sits in front of the app.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'storage',
  slug: 'storage-classes-lifecycle',
  order: 3,
  title: 'S3 storage classes and lifecycle',
  summary: 'Not all data is read every day. Move old files to lower-cost storage automatically, and learn the catch before you need one back in a hurry.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What the main S3 storage classes are for',
    'How a lifecycle rule moves and deletes objects for you',
    'Why archived objects must be restored before you can read them',
    'When Intelligent-Tiering is the easier choice',
  ],

  scene: {
    nodes: [
      { id: 'app', kind: 'ec2', label: 'Your app', sublabel: 'writes logs', pos: [0, 2] },
      { id: 'std', kind: 's3', label: 'S3 Standard', sublabel: 'used every day', pos: [4, 2] },
      { id: 'ia', kind: 's3', label: 'Standard-IA', sublabel: 'used now and then', pos: [7.6, 2] },
      { id: 'gfr', kind: 's3', label: 'Glacier Flexible Retrieval', sublabel: 'archive', pos: [11.2, 2] },
      { id: 'deep', kind: 's3', label: 'Glacier Deep Archive', sublabel: 'archive, rarely read', pos: [16.2, 2] },
      { id: 'it', kind: 's3', label: 'Intelligent-Tiering', sublabel: 'moves objects for you', pos: [0, 6.4] },
    ],
    edges: [
      { id: 'put', from: 'app', to: 'std' },
      { id: 'toIa', from: 'std', to: 'ia' },
      { id: 'toGfr', from: 'ia', to: 'gfr' },
      { id: 'get', from: 'app', to: 'gfr', via: ['std', 'ia'] },
      { id: 'itPut', from: 'app', to: 'it' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Logs nobody reads',
      badge: 'setup',
      text:
        'Your app writes log files to S3 every day, under the prefix `logs/`. You read this week’s logs all the time. Logs older than a month, almost never. ' +
        'But you have to **keep them for a year**. Right now every log sits in the same place, so you pay the same for a file read every hour as for one nobody has opened in months.',
      callout: { type: 'key-idea', text: 'S3 has several **storage classes**. Each one is built for a different pattern: how often you read the data, and how fast you need it back.' },
      metrics: [
        { id: 'old', label: 'Old logs in', value: 'S3 Standard' },
        { id: 'read', label: 'Read an old log', value: 'Milliseconds' },
      ],
      nodes: { app: 'highlight' },
      flows: [{ edge: 'put', kind: 'request', count: 3 }],
    },
    {
      // storage-class-intro (Standard: default; frequently accessed, millisecond access)
      id: 'standard',
      title: 'S3 Standard: the default',
      badge: 'build',
      text:
        'Unless you choose otherwise, objects go into **S3 Standard**, the default storage class. ' +
        'It’s built for data you use often, and you can read any object in **milliseconds**. Perfect for this week’s logs.',
      nodes: { std: 'highlight' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'put', kind: 'response', delayMs: 1200 },
      ],
    },
    {
      // storage-class-intro (Standard-IA: retrieval fee, 30 days, 128 KB; One Zone-IA: one AZ)
      id: 'ia',
      title: 'Standard-IA: for now and then',
      badge: 'build',
      text:
        '**S3 Standard-IA** (infrequent access) is for long-lived data you read rarely, around once a month, but still want in **milliseconds** when you do. There’s a **fee for each GB you read** back. ' +
        'You’re charged for at least **30 days** of storage, and for at least **128 KB** per object, even if it’s smaller.',
      callout: { type: 'watch-out', text: 'There’s also S3 One Zone-IA. It keeps data in only **one** Availability Zone, so it won’t survive the loss of that zone.' },
      nodes: { ia: 'highlight' },
    },
    {
      // storage-class-intro (Glacier Instant Retrieval; Flexible Retrieval: not real-time, restore first, 90 days; Deep Archive: 180 days)
      id: 'archive',
      title: 'The Glacier classes: archives',
      badge: 'build',
      text:
        'For data you hardly ever read, S3 has **archive classes**, designed for low-cost, long-term storage. **Glacier Instant Retrieval** still reads in milliseconds, for data used about once a quarter. ' +
        '**Glacier Flexible Retrieval** is different: objects are **archived** and not available in real time. You must **restore** one before you can read it. ' +
        '**Glacier Deep Archive** is for data that rarely needs to be read at all. These classes have minimum storage durations of **90 days**, or **180 days** for Deep Archive.',
      show: ['deep'],
      nodes: { gfr: 'highlight', deep: 'highlight' },
    },
    {
      // object-mgmt (transition and expiration actions), intro-lifecycle-rules (filter by prefix), lifecycle-transition-general-considerations (128 KB default)
      id: 'lifecycle',
      title: 'A lifecycle rule does the moving',
      badge: 'fix',
      text:
        'You don’t move files by hand. An **S3 Lifecycle configuration** is a set of rules S3 applies for you. Rules have **transition actions**, which move objects to another class, and **expiration actions**, which delete them. ' +
        'Your rule applies to the `logs/` prefix: after **30 days**, move to Standard-IA. After **90 days**, move to Glacier Flexible Retrieval. After **365 days**, delete.',
      callout: { type: 'watch-out', text: 'By default, a lifecycle rule won’t move objects smaller than **128 KB** to another class.' },
      metrics: [
        { id: 'old', label: 'Old logs in', value: 'Glacier', tone: 'good' },
        { id: 'read', label: 'Read an old log', value: 'Untested' },
      ],
      nodes: { deep: 'dim', std: 'highlight', ia: 'highlight', gfr: 'highlight' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'toIa', kind: 'event', delayMs: 900 },
        { edge: 'toGfr', kind: 'event', delayMs: 1900 },
      ],
    },
    {
      // storage-class-intro ("not available for real-time access"; "must first restore")
      id: 'break-it',
      title: 'Break it: we need that log now',
      badge: 'break',
      text:
        'An auditor asks to see a log from **four months ago**, today. Your app tries to read it, and the request fails. ' +
        'That log is now in **Glacier Flexible Retrieval**, so it’s archived and can’t be read in real time. It has to be **restored** first.',
      metrics: [
        { id: 'old', label: 'Old logs in', value: 'Glacier' },
        { id: 'read', label: 'Read an old log', value: 'Restore needed', tone: 'bad' },
      ],
      nodes: { deep: 'dim', app: 'highlight', gfr: 'blocked' },
      flows: [{ edge: 'get', kind: 'blocked', stopAt: 'gfr' }],
    },
    {
      // restoring-objects (temporary copy for a number of days), restoring-objects-retrieval-options (Expedited, Standard, Bulk)
      id: 'fix-it',
      title: 'Fix it: restore, then read',
      badge: 'fix',
      text:
        'You ask S3 to **restore** the log. That makes a **temporary copy** you can read, for as many days as you choose. The archived object stays where it is. ' +
        'How long it takes depends on the retrieval option: **Expedited** in 1 to 5 minutes (for objects under 250 MB), **Standard** in 3 to 5 hours, or **Bulk** in 5 to 12 hours.',
      callout: { type: 'key-idea', text: 'Archive classes are built for low-cost storage, not instant reads. Plan restores before the deadline, not on it.' },
      metrics: [
        { id: 'old', label: 'Old logs in', value: 'Glacier' },
        { id: 'read', label: 'Read an old log', value: 'Minutes to hours', tone: 'warn' },
      ],
      nodes: { deep: 'dim', gfr: 'highlight' },
      flows: [
        { edge: 'get', kind: 'request' },
        { edge: 'get', kind: 'response', delayMs: 2600 },
      ],
    },
    {
      // intelligent-tiering-overview (30 / 90 days; no retrieval fees; monitoring fee; under 128 KB not monitored), storage-class-intro (Instant Retrieval)
      id: 'intelligent',
      title: 'Not sure? Let S3 decide',
      badge: 'fix',
      text:
        'If you can’t predict when data will be read, use **S3 Intelligent-Tiering**. It watches each object and moves it for you: not read for **30 days**, it moves to a lower-cost tier. Not read for **90 days**, to a very low-cost tier that still reads in milliseconds. ' +
        'There are **no retrieval fees**, but a small monitoring fee per object. Objects under 128 KB aren’t monitored and stay in the frequent tier.',
      callout: { type: 'try-it', text: 'If old logs must be readable quickly, Glacier Instant Retrieval is another option: an archive class with millisecond reads.' },
      metrics: [
        { id: 'old', label: 'Old logs in', value: 'Auto-tiered', tone: 'good' },
        { id: 'read', label: 'Read an old log', value: 'Milliseconds', tone: 'good' },
      ],
      show: ['it'],
      nodes: { deep: 'dim', it: 'highlight' },
      flows: [
        { edge: 'itPut', kind: 'request' },
        { edge: 'itPut', kind: 'response', delayMs: 1400 },
      ],
    },
    {
      // lifecycle-transition-general-considerations (charged for the remainder), lifecycle-expire-general-considerations, intro-lifecycle-rules (NoncurrentVersionExpiration)
      id: 'small-print',
      title: 'Read the small print',
      badge: 'build',
      text:
        'Minimum storage durations matter. If you move or delete an object **before** its class’s minimum, you’re **charged for the rest** of that time anyway. ' +
        'So don’t archive data you’ll delete next week. ' +
        'And in a versioned bucket, a lifecycle rule can also **delete old versions** for you after a number of days, so they don’t pile up.',
      nodes: { deep: 'dim', ia: 'highlight', gfr: 'highlight' },
      flows: [
        { edge: 'toIa', kind: 'event' },
        { edge: 'toGfr', kind: 'event', delayMs: 1000 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Storage classes, recapped',
      badge: 'recap',
      text:
        'Keep data you use often in **S3 Standard**. Move data you read less to **Standard-IA**, and archives to the **Glacier** classes. ' +
        'A **lifecycle rule** moves and deletes objects on a schedule. Archived objects in Glacier Flexible Retrieval or Deep Archive must be **restored** before you can read them. ' +
        'Can’t predict access? **Intelligent-Tiering** moves objects for you.',
      callout: { type: 'try-it', text: 'Go back to step 6. Which class would you choose if auditors often ask for old logs?' },
      nodes: { deep: 'dim' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'toIa', kind: 'event', delayMs: 900 },
        { edge: 'toGfr', kind: 'event', delayMs: 1900 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'Understanding and managing Amazon S3 storage classes', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html' },
    { title: 'How S3 Intelligent-Tiering works', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/intelligent-tiering-overview.html' },
    { title: 'Managing the lifecycle of objects', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html' },
    { title: 'Lifecycle configuration elements', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html' },
    { title: 'Transitioning objects using Amazon S3 Lifecycle', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html' },
    { title: 'Expiring objects', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html' },
    { title: 'Restoring an archived object', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects.html' },
    { title: 'Understanding archive retrieval options', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html' },
  ],
};

export default lesson;
