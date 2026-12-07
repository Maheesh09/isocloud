/**
 * Serverless lesson 2: Amazon SQS (decoupling with a queue, retention, receive and delete, visibility
 * timeout, at-least-once delivery, FIFO queues, a poison message, dead-letter queues, Lambda as a
 * consumer).
 *
 * Verified against the Amazon SQS Developer Guide and the AWS Lambda Developer Guide on 2026-12-07.
 * Each AWS statement below matches the page noted next to it in `sources`. Re-verify if you change
 * any claim. Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Receiving a message is drawn as a dot moving from the queue to the worker. In SQS the worker
 *   asks the queue for messages (it polls); the queue doesn't push them.
 * - Moving a message to the dead-letter queue is drawn as an event from the queue to the DLQ.
 * - In steps 1 and 2 the site calls the worker directly; that path runs where the queue will appear.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 3) from the shop site through the queue to the
 * invoice worker; the dead-letter queue sits in front of the queue.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'serverless',
  slug: 'sqs-queues',
  order: 2,
  title: 'SQS: put a queue in between',
  summary: 'When one part of your app is slow or down, the rest shouldn’t fail with it. See how a queue holds the work, and what to do with a message that never succeeds.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'How a queue decouples the part that sends work from the part that does it',
    'Why a consumer has to delete a message, and what the visibility timeout does',
    'Why your code should handle the same message twice',
    'How a dead-letter queue catches messages that keep failing',
  ],

  scene: {
    nodes: [
      { id: 'site', kind: 'ec2', label: 'Shop site', sublabel: 'takes orders', pos: [0, 3] },
      { id: 'queue', kind: 'sqs', label: 'orders', sublabel: 'SQS queue', pos: [5, 3] },
      { id: 'worker', kind: 'ec2', label: 'Invoice worker', sublabel: 'makes invoices', pos: [10, 3] },
      { id: 'dlq', kind: 'sqs', label: 'orders-dlq', sublabel: 'dead-letter queue', pos: [5, 7.5] },
    ],
    edges: [
      { id: 'direct', from: 'site', to: 'worker' },
      { id: 'send', from: 'site', to: 'queue' },
      { id: 'recv', from: 'queue', to: 'worker' },
      { id: 'dead', from: 'queue', to: 'dlq' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Every order needs an invoice',
      badge: 'setup',
      text:
        'When a customer places an order, your shop site asks the **invoice worker** to make an invoice, and waits for the answer before showing “Thank you”. ' +
        'Making an invoice takes a few seconds. On a normal day, that’s fine.',
      metrics: [
        { id: 'orders', label: 'Orders accepted', value: 'All', tone: 'good' },
        { id: 'waiting', label: 'Invoices waiting', value: '0' },
      ],
      flows: [
        { edge: 'direct', kind: 'request' },
        { edge: 'direct', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      id: 'problem',
      title: 'The worker falls behind',
      badge: 'problem',
      text:
        'Then a big sale starts. Orders pour in faster than invoices can be made, and the worker stops responding. ' +
        'Because the site waits for the worker, **orders fail too**, even though nothing is wrong with the site. One slow part takes the whole shop down.',
      metrics: [
        { id: 'orders', label: 'Orders accepted', value: 'Failing', tone: 'bad' },
        { id: 'waiting', label: 'Invoices waiting', value: 'None taken', tone: 'bad' },
      ],
      nodes: { worker: 'failed' },
      flows: [{ edge: 'direct', kind: 'blocked', stopAt: 'worker', count: 3 }],
    },
    {
      // welcome (hosted queue; integrate and decouple), standard-queues (stored in multiple AZs before acknowledging), quotas-messages (retention 4 days default; 1 minute to 14 days)
      id: 'queue',
      title: 'Fix it: a queue in between',
      badge: 'fix',
      text:
        'You put an **Amazon SQS** queue between them. SQS is a hosted queue that lets you **decouple** parts of a system. Now the site **sends a message** (“make an invoice for order 1042”) to the queue and thanks the customer straight away. ' +
        'SQS stores each message in multiple Availability Zones before confirming it. If the worker is down, messages simply **wait**: by default for 4 days, and you can set anything from 1 minute to 14 days.',
      callout: { type: 'key-idea', text: 'The site no longer needs the worker to be up. It only needs the queue.' },
      metrics: [
        { id: 'orders', label: 'Orders accepted', value: 'All', tone: 'good' },
        { id: 'waiting', label: 'Invoices waiting', value: '312, safely', tone: 'warn' },
      ],
      show: ['queue'],
      nodes: { queue: 'highlight', worker: 'failed' },
      flows: [
        { edge: 'send', kind: 'request', count: 3 },
        { edge: 'send', kind: 'response', delayMs: 1100, count: 3 },
      ],
    },
    {
      // welcome (consumer deletes the message), sqs-visibility-timeout (hidden while processed; default 30 s; visible again if not deleted)
      id: 'consume',
      title: 'Receive, work, delete',
      badge: 'build',
      text:
        'The worker comes back and **receives** messages from the queue. Receiving a message doesn’t remove it. Instead, SQS hides it from other consumers for the **visibility timeout**, 30 seconds by default. ' +
        'When the invoice is done, the worker **deletes** the message. If it never does, the message becomes visible again and gets received again.',
      callout: { type: 'watch-out', text: 'Forget the delete, and the same work gets done over and over.' },
      metrics: [
        { id: 'orders', label: 'Orders accepted', value: 'All', tone: 'good' },
        { id: 'waiting', label: 'Invoices waiting', value: 'Going down', tone: 'good' },
      ],
      nodes: { worker: 'highlight' },
      flows: [
        { edge: 'send', kind: 'request' },
        { edge: 'recv', kind: 'event', delayMs: 700, count: 3 },
      ],
    },
    {
      // standard-queues (at least once; more than one copy; best-effort order; idempotent), sqs-fifo-queues (exactly-once processing; order within a message group; limited TPS)
      id: 'at-least-once',
      title: 'Expect the odd duplicate',
      badge: 'build',
      text:
        'A **standard** queue delivers every message **at least once**, and once in a while **more than once**. It also tries to keep messages in order, but doesn’t promise it. ' +
        'So write the worker so that handling the same message twice is harmless, for example by checking whether order 1042 already has an invoice. ' +
        'If you need strict order and **exactly-once processing**, use a **FIFO** queue instead, which handles fewer messages per second.',
      nodes: { worker: 'highlight', queue: 'highlight' },
      flows: [
        { edge: 'recv', kind: 'event' },
        { edge: 'recv', kind: 'event', delayMs: 900 },
      ],
    },
    {
      // sqs-visibility-timeout (not deleted: visible again and received again)
      id: 'break-it',
      title: 'Break it: the message that always fails',
      badge: 'break',
      text:
        'One order has a broken address, and the worker crashes every time it reads it. It never gets to the delete. ' +
        'So after each visibility timeout the message reappears, and is received, and crashes the worker again. And again. It wastes work and keeps tripping up the worker.',
      metrics: [
        { id: 'orders', label: 'Orders accepted', value: 'All', tone: 'good' },
        { id: 'waiting', label: 'Bad message', value: 'Retried again and again', tone: 'bad' },
      ],
      nodes: { worker: 'failed' },
      flows: [
        { edge: 'recv', kind: 'blocked', stopAt: 'worker' },
        { edge: 'recv', kind: 'blocked', stopAt: 'worker', delayMs: 1400 },
        { edge: 'recv', kind: 'blocked', stopAt: 'worker', delayMs: 2800 },
      ],
    },
    {
      // sqs-dead-letter-queues (moved after maxReceiveCount; isolate for debugging)
      id: 'fix-it',
      title: 'Fix it: a dead-letter queue',
      badge: 'fix',
      text:
        'You create a second queue, `orders-dlq`, and set it as the **dead-letter queue** for `orders`, with a **maximum receive count** of 5. ' +
        'Once a message has been received 5 times without being deleted, SQS moves it to the dead-letter queue. The worker carries on with good orders, and you can look at the broken one in peace.',
      callout: { type: 'try-it', text: 'Set an alarm on the dead-letter queue, so someone notices when a message lands there.' },
      metrics: [
        { id: 'orders', label: 'Orders accepted', value: 'All', tone: 'good' },
        { id: 'waiting', label: 'Bad message', value: 'Set aside', tone: 'good' },
      ],
      show: ['dlq'],
      nodes: { dlq: 'highlight', worker: 'highlight' },
      flows: [
        { edge: 'dead', kind: 'event' },
        { edge: 'recv', kind: 'event', delayMs: 900, count: 2 },
      ],
    },
    {
      // with-sqs (Lambda polls; batches; deletes on success; visible again on error), services-sqs-configure (visibility timeout at least six times the function timeout)
      id: 'lambda',
      title: 'Lambda as the worker',
      badge: 'build',
      text:
        'The worker doesn’t have to be a server. A **Lambda function** can read from the queue: Lambda polls the queue and runs your function with a **batch** of messages. ' +
        'If the function succeeds, Lambda deletes the batch. If it fails, the messages become visible again after the visibility timeout. ' +
        'AWS recommends a visibility timeout of at least **six times** the function’s timeout.',
      nodes: { worker: 'highlight' },
      flows: [
        { edge: 'send', kind: 'request', count: 2 },
        { edge: 'recv', kind: 'event', delayMs: 900, count: 2 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'SQS, recapped',
      badge: 'recap',
      text:
        'A **queue** lets the sender hand off work and move on, so a slow or broken worker doesn’t take everything down. ' +
        'Consumers **receive**, do the work, then **delete**; the **visibility timeout** hides a message while it’s being worked on. ' +
        'Standard queues can deliver a message **more than once**, so make handling it twice harmless. A **dead-letter queue** catches messages that keep failing.',
      callout: { type: 'try-it', text: 'Go back to step 2, then jump to step 3. Same sale, same slow worker, no failed orders.' },
      flows: [
        { edge: 'send', kind: 'request' },
        { edge: 'recv', kind: 'event', delayMs: 900 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'What is Amazon Simple Queue Service?', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html' },
    { title: 'Amazon SQS queue types', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-queue-types.html' },
    { title: 'Amazon SQS standard queues', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html' },
    { title: 'Amazon SQS FIFO queues', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-fifo-queues.html' },
    { title: 'Amazon SQS visibility timeout', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html' },
    { title: 'Amazon SQS message quotas', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html' },
    { title: 'Using dead-letter queues in Amazon SQS', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html' },
    { title: 'Using Lambda with Amazon SQS', url: 'https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html' },
    { title: 'Creating and configuring an Amazon SQS event source mapping', url: 'https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-configure.html' },
  ],
};

export default lesson;
