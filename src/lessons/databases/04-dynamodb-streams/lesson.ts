/**
 * Databases lesson 4: DynamoDB Streams (what a stream records, stream view types, a Lambda function
 * triggered by new items, ordering per item, 24-hour retention, a failing record blocking the shard,
 * and how to handle it with retry limits, a maximum record age, batch splitting and an on-failure
 * destination).
 *
 * Verified against the Amazon DynamoDB Developer Guide and the AWS Lambda Developer Guide on 2026-12-18.
 * Each AWS statement below matches the page noted next to it in `sources`. Re-verify if you change any
 * claim. Voice: plain and human, no em or en dashes.
 *
 * Deliberately NOT claimed (the pages read for this lesson don't say it): any default batch size, any
 * default for the retry or record age settings beyond “retries until the data expires”, and which email
 * service the function uses (the text only says the function sends the email).
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The stream is drawn as its own DynamoDB block next to the table. In AWS the stream belongs to the
 *   table; step 2 says so. Shards are not drawn; step 5 explains them.
 * - Lambda reading the stream is drawn as an event dot from the stream to the function. In AWS, Lambda
 *   polls the stream’s shards and then runs the function; step 4 says so.
 * - Sending failure details to the queue is drawn from the function to the queue. In AWS the event
 *   source mapping (Lambda’s reader) sends them, not your code; step 8 says Lambda sends them.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 3) from the shop app through the Orders table and
 * its stream to the email function; the on-failure queue sits in front of the function.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'databases',
  slug: 'dynamodb-streams',
  order: 4,
  title: 'React to changes with DynamoDB Streams',
  summary: 'Run code every time an item changes in a DynamoDB table. See what a stream records, how Lambda reads it, and how one bad record can hold up the ones behind it.',
  minutes: 10,
  level: 'intermediate',
  outcomes: [
    'What a DynamoDB stream records, and for how long',
    'How the four stream view types differ',
    'How a Lambda function runs for new items, and what order changes arrive in',
    'Why one failing record can block a shard, and how to stop it',
  ],

  scene: {
    nodes: [
      { id: 'app', kind: 'ec2', label: 'Shop app', sublabel: 'saves orders', pos: [0, 3] },
      { id: 'table', kind: 'dynamodb', label: 'Orders', sublabel: 'DynamoDB table', pos: [4.5, 3] },
      { id: 'stream', kind: 'dynamodb', label: 'Orders stream', sublabel: 'DynamoDB stream', pos: [9, 3] },
      { id: 'fn', kind: 'lambda', label: 'send-receipt', sublabel: 'Lambda function', pos: [13.5, 3] },
      { id: 'dlq', kind: 'sqs', label: 'receipt-failures', sublabel: 'SQS queue', pos: [13.5, 7.5] },
    ],
    edges: [
      { id: 'write', from: 'app', to: 'table' },
      { id: 'capture', from: 'table', to: 'stream' },
      { id: 'read', from: 'stream', to: 'fn' },
      { id: 'failed', from: 'fn', to: 'dlq' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'A receipt for every new order',
      badge: 'setup',
      text:
        'Your shop app saves every order as an item in the **Orders** DynamoDB table, from the databases lesson before this one. ' +
        'Now the business wants a receipt emailed for each new order. ' +
        'You could add that to the app, but then every checkout would wait for the email. You’d rather have the table tell you when something changes, and handle it separately.',
      metrics: [
        { id: 'orders', label: 'Orders saved', value: 'All', tone: 'good' },
        { id: 'receipts', label: 'Receipts sent', value: 'None', tone: 'bad' },
      ],
      nodes: { table: 'highlight' },
      flows: [{ edge: 'write', kind: 'request', count: 2 }],
    },
    {
      // Streams (time-ordered sequence of item-level modifications; log for up to 24 hours; create, update or delete writes a record; no record if nothing changed; asynchronous, no performance impact)
      id: 'stream',
      title: 'Turn on the table’s stream',
      badge: 'build',
      text:
        'You enable **DynamoDB Streams** on the table. A stream is a **time-ordered** log of changes to items. ' +
        'Whenever an item is created, updated or deleted, DynamoDB writes a **stream record** about it, in near real time. A write that changes nothing makes no record. ' +
        'The stream keeps records for up to **24 hours**. It works asynchronously, so turning it on doesn’t slow the table down.',
      callout: { type: 'key-idea', text: 'The app doesn’t change at all. It writes to the table as before, and the table reports every change.' },
      show: ['stream'],
      nodes: { stream: 'highlight' },
      flows: [
        { edge: 'write', kind: 'request' },
        { edge: 'capture', kind: 'event', delayMs: 900 },
      ],
    },
    {
      // Streams (StreamViewType: KEYS_ONLY, NEW_IMAGE, OLD_IMAGE, NEW_AND_OLD_IMAGES; cannot edit StreamViewType once set up; disable and create a new one)
      id: 'view-types',
      title: 'Choose what each record holds',
      badge: 'build',
      text:
        'When you enable the stream, you pick a **stream view type**. `KEYS_ONLY` records just the item’s key. ' +
        '`NEW_IMAGE` records the whole item after the change, and `OLD_IMAGE` the whole item before it. `NEW_AND_OLD_IMAGES` records both. ' +
        'You need the new order’s email address and total, so you pick `NEW_IMAGE`.',
      callout: { type: 'watch-out', text: 'You can’t change the view type of an existing stream. You’d have to disable it and create a new one.' },
      nodes: { stream: 'highlight' },
      flows: [{ edge: 'capture', kind: 'event' }],
    },
    {
      // Streams.Lambda (triggers; polls four times per second; invoked synchronously), with-ddb (invokes and waits for the result; INSERT and MODIFY in the example event; NewImage)
      id: 'trigger',
      title: 'A Lambda function as the trigger',
      badge: 'build',
      text:
        'You connect the `send-receipt` **Lambda function** to the stream as a **trigger**. Lambda polls the stream four times per second. ' +
        'When there are new records, it runs your function with a **batch** of them and waits for the result. ' +
        'Each record has an `eventName`: `INSERT` for a new item, `MODIFY` for a change. Your function ignores everything except `INSERT`, and sends a receipt using the item’s `NewImage`.',
      metrics: [
        { id: 'orders', label: 'Orders saved', value: 'All', tone: 'good' },
        { id: 'receipts', label: 'Receipts sent', value: 'Every order', tone: 'good' },
      ],
      show: ['fn'],
      nodes: { fn: 'highlight' },
      flows: [
        { edge: 'write', kind: 'request' },
        { edge: 'capture', kind: 'event', delayMs: 800 },
        { edge: 'read', kind: 'event', delayMs: 1600, count: 2 },
      ],
    },
    {
      // Streams (shards; ordering per item, not across a partition; each record appears exactly once in the stream; Lambda reads a shard in sequence-number order), with-ddb (event source mappings process each event at least once; make code idempotent)
      id: 'ordering',
      title: 'Shards, order and duplicates',
      badge: 'build',
      text:
        'Stream records are grouped into **shards**. Lambda reads each shard’s records **in order**. ' +
        'For any one item, records appear in the order the item was changed. That promise is **per item**, not across the whole table. ' +
        'Each record appears in the stream exactly once, but Lambda may process a record **more than once**. So check that an order, say 1042, hasn’t already had its receipt before sending another.',
      callout: { type: 'key-idea', text: 'Write the function so that running it twice on the same record is harmless.' },
      nodes: { stream: 'highlight', fn: 'highlight' },
      flows: [
        { edge: 'read', kind: 'event' },
        { edge: 'read', kind: 'event', delayMs: 900 },
      ],
    },
    {
      // services-dynamodb-errors (function error: retries until records expire; default settings can block the shard for up to one day), services-ddb-batchfailurereporting (checkpoints only when the whole batch succeeds)
      id: 'break-it',
      title: 'Break it: one record that always fails',
      badge: 'break',
      text:
        'Order 1077 has a broken email address, and the function throws an error every time it reads it. ' +
        'By default, Lambda moves past a batch only when the **whole batch** succeeds. Otherwise it retries the batch until it works or the records **expire**. ' +
        'The orders behind 1077 in that shard wait too. With the default settings, one bad record can **block the shard** for up to a day.',
      metrics: [
        { id: 'orders', label: 'Orders saved', value: 'All', tone: 'good' },
        { id: 'receipts', label: 'Receipts sent', value: 'Stuck', tone: 'bad' },
      ],
      nodes: { fn: 'failed', stream: 'highlight' },
      flows: [
        { edge: 'write', kind: 'request', count: 2 },
        { edge: 'capture', kind: 'event', delayMs: 700, count: 2 },
        { edge: 'read', kind: 'blocked', stopAt: 'fn' },
        { edge: 'read', kind: 'blocked', stopAt: 'fn', delayMs: 1400 },
        { edge: 'read', kind: 'blocked', stopAt: 'fn', delayMs: 2800 },
      ],
    },
    {
      // services-dynamodb-errors (MaximumRetryAttempts; MaximumRecordAgeInSeconds; BisectBatchOnFunctionError splits a failed batch, doesn't use the retry quota; then discards and continues)
      id: 'fix-it',
      title: 'Fix it: limit the retries',
      badge: 'fix',
      text:
        'You change the trigger’s settings. `MaximumRetryAttempts` set to 2 and `MaximumRecordAgeInSeconds` set to 3600 (one hour) limit how long Lambda keeps trying. ' +
        'Turning on `BisectBatchOnFunctionError` makes Lambda **split** a failed batch in two, which isolates the bad record. Splitting doesn’t use up the retries. ' +
        'Once a limit is reached, Lambda discards the failed records (after splitting, often just the bad one) and carries on with the shard.',
      callout: { type: 'watch-out', text: 'The age limit applies to every record. If the function falls more than an hour behind, good records are skipped too, so don’t set it too low.' },
      metrics: [
        { id: 'orders', label: 'Orders saved', value: 'All', tone: 'good' },
        { id: 'receipts', label: 'Receipts sent', value: 'Flowing again', tone: 'good' },
      ],
      nodes: { fn: 'highlight' },
      flows: [
        { edge: 'read', kind: 'blocked', stopAt: 'fn' },
        { edge: 'read', kind: 'event', delayMs: 1200, count: 2 },
      ],
    },
    {
      // services-dynamodb-errors (on-failure destination: SNS topic, SQS queue or S3 bucket; JSON metadata about the failed invocation; records not included for SQS and SNS; retrieve them from the stream before they expire)
      id: 'on-failure',
      title: 'Fix it: keep a note of what failed',
      badge: 'fix',
      text:
        'Discarding a record quietly isn’t great: someone should email that customer. So you add an **on-failure destination**, the SQS queue `receipt-failures`. ' +
        'When Lambda gives up on a batch, it sends the queue a JSON document with **details about the failed batch**. The records themselves aren’t included, but the details let you find them in the stream.',
      callout: { type: 'watch-out', text: 'Use those details to read the failed records from the stream before they’re 24 hours old. After that they can be gone for good.' },
      show: ['dlq'],
      nodes: { dlq: 'highlight' },
      flows: [
        { edge: 'read', kind: 'blocked', stopAt: 'fn' },
        { edge: 'failed', kind: 'event', delayMs: 1000 },
        { edge: 'read', kind: 'event', delayMs: 1800, count: 2 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'DynamoDB Streams, recapped',
      badge: 'recap',
      text:
        'A **stream** records every change to a table’s items, in order for each item, and keeps it for up to **24 hours**. The **view type** decides what each record holds. ' +
        'A **Lambda trigger** reads the stream in batches and may process a record more than once, so make it safe to run twice. ' +
        'By default a failing record is retried until it expires and **blocks its shard**. Limit the retries and the record age, split failed batches, and send failure details to an **on-failure destination**.',
      callout: { type: 'try-it', text: 'Go back to step 6, then jump to step 7. Same bad order, but this time the other receipts go out.' },
      flows: [
        { edge: 'write', kind: 'request' },
        { edge: 'capture', kind: 'event', delayMs: 800 },
        { edge: 'read', kind: 'event', delayMs: 1600 },
      ],
    },
  ],

  // All read and checked on 2026-12-18.
  sources: [
    { title: 'Change data capture for DynamoDB Streams', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html' },
    { title: 'DynamoDB Streams and AWS Lambda triggers', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.Lambda.html' },
    { title: 'Using AWS Lambda with Amazon DynamoDB', url: 'https://docs.aws.amazon.com/lambda/latest/dg/with-ddb.html' },
    { title: 'Retain discarded records for a DynamoDB event source in Lambda', url: 'https://docs.aws.amazon.com/lambda/latest/dg/services-dynamodb-errors.html' },
    { title: 'Configuring partial batch response with DynamoDB and Lambda', url: 'https://docs.aws.amazon.com/lambda/latest/dg/services-ddb-batchfailurereporting.html' },
  ],
};

export default lesson;
