/**
 * Databases lesson 3: Amazon DynamoDB (serverless NoSQL, tables and items, partition and sort keys,
 * capacity modes and throttling, Scan vs Query, global secondary indexes, read consistency).
 *
 * Verified against the Amazon DynamoDB Developer Guide on 2026-12-07. Each AWS statement below
 * matches the page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The table and its index are drawn as two DynamoDB blocks. In AWS the index belongs to the table.
 * - Copying new items into the index is drawn as an event from the table to the index.
 * - The app is drawn as an EC2 instance outside any VPC; where it runs doesn't matter here.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): the app at the front left; the Orders table at the back;
 * the index (shown in step 7) to the right. Each path from the app runs along the app's row first,
 * then turns up to its target, so the paths don't cross any block.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'databases',
  slug: 'dynamodb',
  order: 3,
  title: 'DynamoDB: keys decide everything',
  summary: 'A database with no servers at all. Learn how DynamoDB finds items by key, why reading the whole table hurts, and how an index fixes it.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What “serverless NoSQL” means for you',
    'How tables, items and primary keys fit together',
    'Why Query is fast and Scan is costly',
    'How a global secondary index adds another way to look things up',
  ],

  scene: {
    nodes: [
      { id: 'app', kind: 'ec2', label: 'Shop app', sublabel: 'EC2', pos: [0, 8] },
      { id: 'table', kind: 'dynamodb', label: 'Orders', sublabel: 'DynamoDB table', pos: [7, 3] },
      { id: 'gsi', kind: 'dynamodb', label: 'StatusIndex', sublabel: 'global secondary index', pos: [11.4, 6] },
    ],
    edges: [
      { id: 'req', from: 'app', to: 'table' },
      { id: 'idx', from: 'app', to: 'gsi' },
      { id: 'copy', from: 'table', to: 'gsi' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Orders, lots of them',
      badge: 'setup',
      text:
        'Your shop stores every order. Customers look up their own orders all the time, and on a big sale day traffic jumps tenfold. ' +
        'You want lookups to stay fast no matter how many orders pile up, and you don’t want to manage database servers at all.',
      metrics: [
        { id: 'speed', label: 'Order lookups', value: 'Fast', tone: 'good' },
        { id: 'throttled', label: 'Requests throttled', value: 'None', tone: 'good' },
      ],
      nodes: { app: 'highlight' },
    },
    {
      // Introduction (serverless, fully managed NoSQL; no servers to provision or patch; single-digit ms; three AZs)
      id: 'dynamodb',
      title: 'A database with no servers',
      badge: 'build',
      text:
        '**Amazon DynamoDB** is a **serverless**, fully managed **NoSQL** database. You don’t provision servers, or patch or install anything. You create a table and use it. ' +
        'It’s built for **single-digit millisecond** performance at any scale, and it automatically copies your data across **three Availability Zones**.',
      callout: { type: 'key-idea', text: 'With RDS you still pick a DB instance. With DynamoDB there’s no instance to pick at all.' },
      show: ['table'],
      nodes: { table: 'highlight' },
    },
    {
      // HowItWorks.CoreComponents (table, items, attributes; items can differ; primary key)
      id: 'items',
      title: 'Tables, items and attributes',
      badge: 'build',
      text:
        'A **table** is a collection of **items**, and each item is a collection of **attributes**. One order is one item, with attributes like `customerId`, `orderDate`, `total` and `status`. ' +
        'Items don’t all need the same attributes. The one thing every item must have is the table’s **primary key**, which identifies it uniquely.',
      nodes: { table: 'highlight' },
      flows: [{ edge: 'req', kind: 'request', count: 2 }],
    },
    {
      // HowItWorks.CoreComponents (simple vs composite key; hash function picks the partition), Query (partition key value required; sort key narrows)
      id: 'keys',
      title: 'The key is the address',
      badge: 'build',
      text:
        'Your key has two parts: a **partition key**, `customerId`, and a **sort key**, `orderDate`. DynamoDB feeds the partition key into a hash function to decide **where** an item is stored. ' +
        'So a **Query** that gives `customerId = "c-42"` goes straight to that customer’s orders, and a condition on `orderDate` can narrow them down, like “this month only”.',
      callout: { type: 'key-idea', text: 'In DynamoDB, you design the key around the questions your app will ask.' },
      nodes: { table: 'highlight', app: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'req', kind: 'response', delayMs: 1300 },
      ],
    },
    {
      // capacity-mode (on-demand default and recommended; provisioned: you specify reads and writes per second), GSI (exceeding capacity: throttled)
      id: 'capacity',
      title: 'Paying for reads and writes',
      badge: 'build',
      text:
        'Each table has a **capacity mode**. **On-demand** is the default, and AWS recommends it for most workloads: DynamoDB scales up and down with your traffic. ' +
        'With **provisioned** capacity, you set how many reads and writes per second the table can handle. Your team chose provisioned for the Orders table. ' +
        'If requests go over that limit, they’re **throttled**.',
      nodes: { table: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request', count: 3 },
        { edge: 'req', kind: 'response', delayMs: 1300, count: 3 },
      ],
    },
    {
      // Scan (reads every item; filter applied after, same read capacity), bp-query-scan (less efficient; can use up a large table's throughput)
      id: 'break-it',
      title: 'Break it: “find all pending orders”',
      badge: 'break',
      text:
        'The support team wants a list of every order with `status = "PENDING"`. `status` isn’t part of the key, so a developer uses a **Scan** with a filter. ' +
        'A Scan **reads every item in the table**. The filter is applied afterwards, so it uses the **same read capacity** as reading everything. ' +
        'On a large table, one Scan can use up the provisioned throughput, and customers’ own lookups start getting **throttled**.',
      metrics: [
        { id: 'speed', label: 'Order lookups', value: 'Failing', tone: 'bad' },
        { id: 'throttled', label: 'Requests throttled', value: 'Many', tone: 'bad' },
      ],
      nodes: { table: 'failed', app: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request', count: 4 },
        { edge: 'req', kind: 'blocked', stopAt: 'table', delayMs: 1400, count: 2 },
      ],
    },
    {
      // GSI (query with an alternate key), HowItWorks.CoreComponents (index with different partition and sort key)
      id: 'fix-it',
      title: 'Fix it: an index for that question',
      badge: 'fix',
      text:
        'You add a **global secondary index** called `StatusIndex`, with `status` as its partition key and `orderDate` as its sort key. ' +
        'An index lets you query the data using an **alternate key**. Now support runs a **Query** on the index for `"PENDING"`, which reads only the matching orders. Customers’ lookups are fast again.',
      metrics: [
        { id: 'speed', label: 'Order lookups', value: 'Fast', tone: 'good' },
        { id: 'throttled', label: 'Requests throttled', value: 'None', tone: 'good' },
      ],
      show: ['gsi'],
      nodes: { gsi: 'highlight' },
      flows: [
        { edge: 'copy', kind: 'event' },
        { edge: 'idx', kind: 'request', delayMs: 700 },
        { edge: 'idx', kind: 'response', delayMs: 2000 },
        { edge: 'req', kind: 'request', delayMs: 300 },
        { edge: 'req', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // HowItWorks.ReadConsistency (eventually consistent default; ConsistentRead; tables and LSIs only), GSI (updated asynchronously)
      id: 'consistency',
      title: 'How fresh is a read?',
      badge: 'build',
      text:
        'By default, DynamoDB reads are **eventually consistent**: a read right after a write might not include it yet. On a table you can ask for a **strongly consistent** read by setting `ConsistentRead` to true. ' +
        'Global secondary indexes are always **eventually consistent**. They’re updated asynchronously, so a brand new order can take a moment to show up in `StatusIndex`.',
      callout: { type: 'watch-out', text: 'You can’t ask a global secondary index for a strongly consistent read. If you need the very latest, read from the table by its key.' },
      nodes: { gsi: 'highlight', table: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'copy', kind: 'event', delayMs: 1300 },
        { edge: 'idx', kind: 'request', delayMs: 600 },
        { edge: 'idx', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'DynamoDB, recapped',
      badge: 'recap',
      text:
        '**DynamoDB** is a serverless NoSQL database: tables of **items**, each found by its **primary key** (a partition key, plus an optional sort key). ' +
        'A **Query** by key goes straight to the data. A **Scan** reads the whole table, and can use up its capacity. ' +
        'For a new kind of question, add a **global secondary index** with a key that fits it. Reads are eventually consistent unless you ask for strong consistency.',
      callout: { type: 'try-it', text: 'List the questions your app asks most. Could each one be answered by a key or an index?' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'idx', kind: 'request', delayMs: 400 },
        { edge: 'req', kind: 'response', delayMs: 1400 },
        { edge: 'idx', kind: 'response', delayMs: 1800 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'What is Amazon DynamoDB?', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html' },
    { title: 'Core components of Amazon DynamoDB', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.CoreComponents.html' },
    { title: 'DynamoDB throughput capacity', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html' },
    { title: 'Querying tables in DynamoDB', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.html' },
    { title: 'Scanning tables in DynamoDB', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Scan.html' },
    { title: 'Best practices for querying and scanning data in DynamoDB', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-query-scan.html' },
    { title: 'Using Global Secondary Indexes in DynamoDB', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html' },
    { title: 'DynamoDB read consistency', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html' },
  ],
};

export default lesson;
