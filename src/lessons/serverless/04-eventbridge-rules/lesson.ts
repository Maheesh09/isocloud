/**
 * Serverless lesson 4: Amazon EventBridge (event buses, events, rules, event patterns, targets,
 * exact matching, testing patterns, retries and dead-letter queues).
 *
 * Verified against the Amazon EventBridge User Guide on 2026-12-07. Each AWS statement below matches
 * the page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Rules are drawn as their own blocks between the bus and their targets. In EventBridge a rule
 *   belongs to the event bus; it isn't a separate hop.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): the shop site sends to the bus; two rules branch off the
 * bus (big orders at the back, refunds at the front), each with its target behind it.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'serverless',
  slug: 'eventbridge-rules',
  order: 4,
  title: 'EventBridge: send each event where it belongs',
  summary: 'Let rules read every event and route it to the right place. Learn event patterns, and why one changed letter can make events vanish.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What an event bus and an event are',
    'How a rule’s event pattern picks events',
    'Why matching is exact, and how to test a pattern',
    'What happens when a target can’t be reached',
  ],

  scene: {
    nodes: [
      { id: 'site', kind: 'ec2', label: 'Shop site', sublabel: 'event source', pos: [0, 5] },
      { id: 'bus', kind: 'eventbridge', label: 'Event bus', sublabel: 'EventBridge', pos: [5, 5] },
      { id: 'r1', kind: 'eventbridge', label: 'big-orders', sublabel: 'rule', pos: [10, 2] },
      { id: 'sales', kind: 'lambda', label: 'alert-sales', sublabel: 'Lambda function', pos: [15, 2] },
      { id: 'r2', kind: 'eventbridge', label: 'refunds', sublabel: 'rule', pos: [10, 8] },
      { id: 'support', kind: 'sqs', label: 'refund-requests', sublabel: 'SQS queue', pos: [15, 8] },
    ],
    edges: [
      { id: 'put', from: 'site', to: 'bus' },
      { id: 'toR1', from: 'bus', to: 'r1' },
      { id: 'r1Sales', from: 'r1', to: 'sales' },
      { id: 'toR2', from: 'bus', to: 'r2' },
      { id: 'r2Support', from: 'r2', to: 'support' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Two teams, one stream of events',
      badge: 'setup',
      text:
        'The shop site knows when things happen: an order is placed, a refund is asked for. Now two teams want to know too. ' +
        '**Sales** wants to hear about every big order right away, and **support** wants every refund request. ' +
        'Nobody wants to change the site’s code each time a team has a new idea.',
      metrics: [
        { id: 'sales', label: 'Sales told', value: 'No', tone: 'bad' },
        { id: 'support', label: 'Support told', value: 'No', tone: 'bad' },
      ],
      nodes: { site: 'highlight' },
    },
    {
      // eb-event-bus (source sends to a bus; default bus gets AWS service events; no match → no action), eb-events (JSON, same top-level fields)
      id: 'bus',
      title: 'Events go to a bus',
      badge: 'build',
      text:
        'With **Amazon EventBridge**, the site sends each **event** to an **event bus**. An event is a small JSON object saying what happened. ' +
        'Every event has the same top-level fields, such as `source` (here `shop`), `detail-type` (`Order Placed`) and `detail` (the order itself). ' +
        'Right now the bus has no rules, and an event that matches no rule makes EventBridge take no action.',
      callout: { type: 'key-idea', text: 'Every account has a default event bus, which automatically receives events from AWS services. Your own app can send events too.' },
      show: ['bus'],
      nodes: { bus: 'highlight' },
      flows: [{ edge: 'put', kind: 'event', count: 2 }],
    },
    {
      // eb-rules (which events to which targets), eb-create-pattern (same structure as events; values in arrays), eb-create-pattern-operators (numeric)
      id: 'rule',
      title: 'A rule with an event pattern',
      badge: 'build',
      text:
        'A **rule** says which events go to which **targets**. It picks events with an **event pattern**, which has the same shape as the events it matches. ' +
        'The `big-orders` rule matches `source` `shop`, `detail-type` `Order Placed`, and a `total` above 500 (a **numeric** match). ' +
        'Its target is the `alert-sales` Lambda function.',
      metrics: [
        { id: 'sales', label: 'Sales told', value: 'Big orders', tone: 'good' },
        { id: 'support', label: 'Support told', value: 'No', tone: 'bad' },
      ],
      show: ['r1', 'sales'],
      nodes: { r1: 'highlight' },
      flows: [
        { edge: 'put', kind: 'event' },
        { edge: 'toR1', kind: 'event', delayMs: 900 },
        { edge: 'r1Sales', kind: 'event', delayMs: 1800 },
      ],
    },
    {
      // eb-create-pattern (ignores fields not in the pattern; event must contain all listed fields), eb-event-patterns-arrays (any value in the array)
      id: 'match',
      title: 'Match or no match',
      badge: 'build',
      text:
        'Two orders arrive. One is for 900, so it matches and sales hears about it. The other is for 40, so it doesn’t match and the rule does nothing with it. ' +
        'EventBridge **ignores** event fields the pattern doesn’t mention, like the customer’s name. But the event must contain **every field** the pattern lists. ' +
        'Pattern values go in a list, and the event matches if **any one** of them matches.',
      nodes: { r1: 'highlight' },
      flows: [
        { edge: 'put', kind: 'event', count: 2 },
        { edge: 'toR1', kind: 'event', delayMs: 900 },
        { edge: 'toR1', kind: 'dropped', stopAt: 'r1', delayMs: 1500 },
        { edge: 'r1Sales', kind: 'event', delayMs: 1800 },
      ],
    },
    {
      // eb-event-bus (an event might match multiple rules; up to five targets), eb-rules (targets run in parallel), eb-targets (up to five)
      id: 'second-rule',
      title: 'More rules, same events',
      badge: 'build',
      text:
        'Support gets a rule too. `refunds` matches events with `detail-type` `Refund Requested` and sends them to the `refund-requests` SQS queue. ' +
        'The site didn’t change at all. An event can match **several rules**, and each rule can have up to **five targets**, which run in parallel.',
      metrics: [
        { id: 'sales', label: 'Sales told', value: 'Big orders', tone: 'good' },
        { id: 'support', label: 'Support told', value: 'Refunds', tone: 'good' },
      ],
      show: ['r2', 'support'],
      nodes: { r2: 'highlight' },
      flows: [
        { edge: 'put', kind: 'event', count: 2 },
        { edge: 'toR1', kind: 'event', delayMs: 900 },
        { edge: 'r1Sales', kind: 'event', delayMs: 1800 },
        { edge: 'toR2', kind: 'event', delayMs: 1300 },
        { edge: 'r2Support', kind: 'event', delayMs: 2200 },
      ],
    },
    {
      // eb-create-pattern (exact character-by-character matching without case-folding), eb-event-bus (no match → no action)
      id: 'break-it',
      title: 'Break it: one small letter',
      badge: 'break',
      text:
        'A new version of the site goes live. It now sends `detail-type` as `order placed`, in lower case. ' +
        'For strings, EventBridge uses **exact, character-by-character** matching, with no case folding. `order placed` is not `Order Placed`, so `big-orders` no longer matches. ' +
        'EventBridge takes no action. The site works fine, and sales quietly stops hearing about big orders.',
      metrics: [
        { id: 'sales', label: 'Sales told', value: 'Nothing since Tuesday', tone: 'bad' },
        { id: 'support', label: 'Support told', value: 'Refunds', tone: 'good' },
      ],
      nodes: { r1: 'blocked', sales: 'dim' },
      flows: [
        { edge: 'put', kind: 'event', count: 2 },
        { edge: 'toR1', kind: 'blocked', stopAt: 'r1', delayMs: 900, count: 2 },
      ],
    },
    {
      // eb-patterns-best-practices (validate patterns: Sandbox, test-event-pattern), eb-event-pattern-sandbox, eb-create-pattern (TestEventPattern), eb-create-pattern-operators (equals-ignore-case)
      id: 'fix-it',
      title: 'Fix it: test your patterns',
      badge: 'fix',
      text:
        'The site goes back to `Order Placed`, and sales hears about big orders again. To catch this next time, **test patterns** against real sample events: in the console’s **Sandbox**, or with the `TestEventPattern` API. ' +
        'AWS strongly recommends validating your event patterns. ' +
        'If case really doesn’t matter for a field, a pattern can use `equals-ignore-case`, which matches strings regardless of case.',
      metrics: [
        { id: 'sales', label: 'Sales told', value: 'Big orders', tone: 'good' },
        { id: 'support', label: 'Support told', value: 'Refunds', tone: 'good' },
      ],
      nodes: { r1: 'highlight' },
      flows: [
        { edge: 'put', kind: 'event' },
        { edge: 'toR1', kind: 'event', delayMs: 900 },
        { edge: 'r1Sales', kind: 'event', delayMs: 1800 },
      ],
    },
    {
      // eb-rule-retry-policy (24 hours, up to 185 times; then dropped), eb-rule-dlq (standard SQS queue for undelivered events)
      id: 'retries',
      title: 'When a target can’t be reached',
      badge: 'problem',
      text:
        'What if `alert-sales` can’t be reached? By default, EventBridge **retries** for 24 hours and up to 185 times, waiting longer between tries. ' +
        'If the event still isn’t delivered, it’s **dropped**. Give an important target a **dead-letter queue**: a standard SQS queue where EventBridge keeps events it couldn’t deliver.',
      callout: { type: 'watch-out', text: 'Some events are dropped or sent to a dead-letter queue without any retries, so check the dead-letter queue, not just the target.' },
      nodes: { sales: 'failed' },
      flows: [
        { edge: 'put', kind: 'event' },
        { edge: 'toR1', kind: 'event', delayMs: 900 },
        { edge: 'r1Sales', kind: 'blocked', stopAt: 'sales', delayMs: 1800, count: 2 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'EventBridge, recapped',
      badge: 'recap',
      text:
        'Sources send **events** to an **event bus**. **Rules** use **event patterns** to pick events and send them to up to five **targets** each. ' +
        'Matching is exact, so **test your patterns** with sample events. ' +
        'If a target can’t be reached, EventBridge retries for up to 24 hours, then drops the event unless you gave the target a **dead-letter queue**.',
      callout: { type: 'try-it', text: 'Sales now only wants big orders from one country. Which field would you add to the big-orders pattern?' },
      flows: [
        { edge: 'put', kind: 'event', count: 2 },
        { edge: 'toR1', kind: 'event', delayMs: 900 },
        { edge: 'r1Sales', kind: 'event', delayMs: 1800 },
        { edge: 'toR2', kind: 'event', delayMs: 1300 },
        { edge: 'r2Support', kind: 'event', delayMs: 2200 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'What Is Amazon EventBridge?', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html' },
    { title: 'Amazon EventBridge event bus (default and Classic)', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-bus.html' },
    { title: 'Events in Amazon EventBridge', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-events.html' },
    { title: 'Rules in Amazon EventBridge', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-rules.html' },
    { title: 'Event bus targets in Amazon EventBridge', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-targets.html' },
    { title: 'Event pattern syntax', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-create-pattern.html' },
    { title: 'Matching on multiple values for an event field in Amazon EventBridge', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns-arrays.html' },
    { title: 'Comparison operators for use in event patterns in Amazon EventBridge', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-create-pattern-operators.html' },
    { title: 'Best practices for Amazon EventBridge event patterns', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-patterns-best-practices.html' },
    { title: 'Testing event patterns using the EventBridge Sandbox', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-pattern-sandbox.html' },
    { title: 'How EventBridge retries delivering events', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-rule-retry-policy.html' },
    { title: 'Using dead-letter queues to process undelivered events in EventBridge', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-rule-dlq.html' },
  ],
};

export default lesson;
