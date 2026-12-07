/**
 * Serverless lesson 3: Amazon SNS (topics, subscriptions, fanout, push delivery, SQS as a subscriber,
 * filter policies, delivery retries, dead-letter queues).
 *
 * Verified against the Amazon SNS Developer Guide on 2026-12-07. Each AWS statement below matches the
 * page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The partner's HTTPS endpoint is drawn as an internet block.
 * - The dead-letter queue belongs to the partner's subscription; it's drawn fed from the topic.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): the shop site at the back, the topic in front of it, and
 * the three subscribers in a row at the front (queue, function, partner), so the topic's paths fan
 * out like a T. The dead-letter queue (shown in step 8) sits at the end of the row.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'serverless',
  slug: 'sns-fanout',
  order: 3,
  title: 'SNS: one message, many listeners',
  summary: 'Tell everyone who cares that an order happened, with one message. Learn fanout, filters, and what happens when a subscriber is down for days.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What topics, publishers and subscribers are',
    'How fanout sends one message to many places at once',
    'How a filter policy keeps messages a subscriber doesn’t need',
    'Why a subscription needs a dead-letter queue',
  ],

  scene: {
    nodes: [
      { id: 'site', kind: 'ec2', label: 'Shop site', sublabel: 'publisher', pos: [8, 0] },
      { id: 'topic', kind: 'sns', label: 'order-placed', sublabel: 'SNS topic', pos: [8, 4] },
      { id: 'inv', kind: 'sqs', label: 'invoices', sublabel: 'SQS queue', pos: [4, 10] },
      { id: 'ship', kind: 'lambda', label: 'book-courier', sublabel: 'Lambda function', pos: [8, 10] },
      { id: 'partner', kind: 'internet', label: 'Partner API', sublabel: 'HTTPS endpoint', pos: [12, 10] },
      { id: 'dlq', kind: 'sqs', label: 'partner-dlq', sublabel: 'dead-letter queue', pos: [16, 10] },
    ],
    edges: [
      { id: 'pub', from: 'site', to: 'topic' },
      { id: 'toInv', from: 'topic', to: 'inv' },
      { id: 'toShip', from: 'topic', to: 'ship' },
      { id: 'toPartner', from: 'topic', to: 'partner' },
      { id: 'toDlq', from: 'topic', to: 'dlq' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'One order, three jobs',
      badge: 'setup',
      text:
        'When an order is placed, three things must happen: make an **invoice**, book a **courier**, and tell a **partner** company through their API. ' +
        'Right now the shop site calls each one itself, in turn. Every new job means changing the site’s code, and if one of them is slow, checkout waits.',
      metrics: [
        { id: 'calls', label: 'Site calls per order', value: '3, one by one', tone: 'warn' },
        { id: 'partner', label: 'Partner told', value: 'Yes', tone: 'good' },
      ],
      nodes: { site: 'highlight' },
    },
    {
      // welcome (managed; delivers from publishers to subscribers; publishers send to a topic)
      id: 'topic',
      title: 'Publish once, to a topic',
      badge: 'build',
      text:
        '**Amazon SNS** is a fully managed service that delivers messages from **publishers** to **subscribers**. Publishers send messages to a **topic**, which acts as a channel between them. ' +
        'You create a topic called `order-placed`. Now the site does one thing per order: it **publishes** one message to the topic.',
      metrics: [
        { id: 'calls', label: 'Site calls per order', value: '1', tone: 'good' },
        { id: 'partner', label: 'Partner told', value: 'Not yet' },
      ],
      show: ['topic'],
      nodes: { topic: 'highlight' },
      flows: [{ edge: 'pub', kind: 'request' }],
    },
    {
      // welcome (endpoint types: SQS, Lambda, HTTP(S), email, SMS, mobile push), sns-create-subscribe-endpoint-to-topic (begins to receive)
      id: 'subscribe',
      title: 'Subscribers sign up',
      badge: 'build',
      text:
        'Each job **subscribes** to the topic: the `invoices` queue, the `book-courier` Lambda function, and the partner’s **HTTPS** endpoint. SNS can also deliver to email, text messages (SMS) and mobile push. ' +
        'Once a subscription is set up, that endpoint begins to receive every message published to the topic.',
      show: ['inv', 'ship', 'partner'],
      nodes: { inv: 'highlight', ship: 'highlight', partner: 'highlight' },
    },
    {
      // welcome (replicated and pushed to multiple endpoints; parallel asynchronous processing), sns-sqs-as-subscriber (push, no polling)
      id: 'fanout',
      title: 'Fanout',
      badge: 'build',
      text:
        'The site publishes one message. SNS **copies** it and **pushes** it to every subscriber, so all three jobs start at the same time, in parallel. This is called **fanout**. ' +
        'Subscribers don’t ask SNS for messages: SNS pushes to them.',
      callout: { type: 'key-idea', text: 'Need a fourth job? Add a fourth subscription. The site’s code doesn’t change.' },
      metrics: [
        { id: 'calls', label: 'Site calls per order', value: '1', tone: 'good' },
        { id: 'partner', label: 'Partner told', value: 'Yes', tone: 'good' },
      ],
      nodes: { topic: 'highlight' },
      flows: [
        { edge: 'pub', kind: 'request' },
        { edge: 'toInv', kind: 'event', delayMs: 1000 },
        { edge: 'toShip', kind: 'event', delayMs: 1000 },
        { edge: 'toPartner', kind: 'event', delayMs: 1000 },
      ],
    },
    {
      // sns-sqs-as-subscriber (messages persist in an SQS queue)
      id: 'queue',
      title: 'Why a queue as a subscriber',
      badge: 'build',
      text:
        'The invoices go to an **SQS queue**, not straight to the invoice worker. That’s the queue from the last lesson doing its job: messages **wait in the queue** until the worker is ready. ' +
        'SNS plus SQS is a common pair: SNS spreads the message out, and each queue holds its copy until it’s handled.',
      nodes: { inv: 'highlight' },
      flows: [
        { edge: 'pub', kind: 'request', count: 3 },
        { edge: 'toInv', kind: 'event', delayMs: 1000, count: 3 },
      ],
    },
    {
      // sns-message-filtering (filter policy on the subscription; otherwise not sent)
      id: 'filter',
      title: 'Only what you need: filters',
      badge: 'build',
      text:
        'Some orders are digital, like gift cards, and need no courier. You give the `book-courier` subscription a **filter policy** that only accepts messages where `type` is `physical`. ' +
        'For a gift card order, SNS **doesn’t send** the message to that subscriber at all. The other two still get it.',
      nodes: { ship: 'dim' },
      flows: [
        { edge: 'pub', kind: 'request' },
        { edge: 'toInv', kind: 'event', delayMs: 1000 },
        { edge: 'toPartner', kind: 'event', delayMs: 1000 },
      ],
    },
    {
      // sns-message-delivery-retries (retries per delivery policy; then stops and discards)
      id: 'break-it',
      title: 'Break it: the partner is down',
      badge: 'break',
      text:
        'The partner’s API goes down for a weekend. SNS can’t deliver to it, so it **retries**, following the subscription’s **delivery policy**. ' +
        'But retries run out. When the delivery policy is exhausted, SNS stops retrying and **discards the message**. On Monday, the partner has no idea about the weekend’s orders.',
      metrics: [
        { id: 'calls', label: 'Site calls per order', value: '1', tone: 'good' },
        { id: 'partner', label: 'Partner told', value: 'Orders lost', tone: 'bad' },
      ],
      nodes: { partner: 'failed' },
      flows: [
        { edge: 'pub', kind: 'request' },
        { edge: 'toInv', kind: 'event', delayMs: 1000 },
        { edge: 'toShip', kind: 'event', delayMs: 1000 },
        { edge: 'toPartner', kind: 'dropped', delayMs: 1000, count: 2 },
      ],
    },
    {
      // sns-dead-letter-queues (an SQS queue the subscription targets), sns-message-delivery-retries (AWS managed endpoints: 100,015 attempts over 23 days)
      id: 'fix-it',
      title: 'Fix it: a dead-letter queue',
      badge: 'fix',
      text:
        'You attach a **dead-letter queue** to the partner’s subscription: an SQS queue, `partner-dlq`. Messages SNS can’t deliver go there instead of being thrown away. ' +
        'When the partner is back, you send them what they missed. ' +
        'For AWS endpoints like SQS and Lambda, SNS retries much harder: up to 100,015 times over 23 days.',
      metrics: [
        { id: 'calls', label: 'Site calls per order', value: '1', tone: 'good' },
        { id: 'partner', label: 'Partner told', value: 'Kept for later', tone: 'good' },
      ],
      show: ['dlq'],
      nodes: { partner: 'failed', dlq: 'highlight' },
      flows: [
        { edge: 'pub', kind: 'request' },
        { edge: 'toPartner', kind: 'blocked', stopAt: 'partner', delayMs: 1000 },
        { edge: 'toDlq', kind: 'event', delayMs: 1800 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'SNS, recapped',
      badge: 'recap',
      text:
        'A publisher sends a message to an **SNS topic**, and SNS **pushes** a copy to every **subscriber**: queues, functions, HTTPS endpoints and more. That’s **fanout**. ' +
        'A **filter policy** lets a subscriber skip messages it doesn’t need. ' +
        'If delivery keeps failing, SNS gives up after its retries, so attach a **dead-letter queue** to subscriptions you can’t afford to lose.',
      callout: { type: 'try-it', text: 'Which of the three subscribers would you add a dead-letter queue to first, and why?' },
      flows: [
        { edge: 'pub', kind: 'request' },
        { edge: 'toInv', kind: 'event', delayMs: 1000 },
        { edge: 'toShip', kind: 'event', delayMs: 1000 },
        { edge: 'toPartner', kind: 'event', delayMs: 1000 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'What is Amazon SNS?', url: 'https://docs.aws.amazon.com/sns/latest/dg/welcome.html' },
    { title: 'Creating a subscription to an Amazon SNS topic', url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-create-subscribe-endpoint-to-topic.html' },
    { title: 'Fanout Amazon SNS notifications to Amazon SQS queues for asynchronous processing', url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html' },
    { title: 'Amazon SNS message filtering', url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html' },
    { title: 'Amazon SNS message delivery retries', url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html' },
    { title: 'Amazon SNS dead-letter queues', url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-dead-letter-queues.html' },
  ],
};

export default lesson;
