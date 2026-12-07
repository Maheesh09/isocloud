/**
 * Observability lesson 2: Amazon CloudWatch Logs (log events, streams and groups, Lambda logging,
 * Logs Insights, retention, metric filters and alarms).
 *
 * Verified against the Amazon CloudWatch Logs User Guide and the AWS Lambda Developer Guide on
 * 2026-12-07. Each AWS statement below matches the page noted next to it in `sources`.
 * Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Accuracy notes:
 * - The Lambda docs don't say how Lambda splits logs into streams, so the text describes streams
 *   in general terms only.
 * - The Logs Insights step doesn't show query syntax; it only says what the tool does.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): a loop. Function → log group → metric filter → alarm run
 * down to the right; the alarm's topic emails "You", who reads the log group with Logs Insights.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'observability',
  slug: 'cloudwatch-logs',
  order: 2,
  title: 'CloudWatch Logs: from records to alerts',
  summary: 'Find out why something failed, and get told when it starts failing. Learn log groups, Logs Insights, retention, and metric filters.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What log events, log streams and log groups are',
    'Where a Lambda function’s logs go',
    'Why you should set a retention period',
    'How a metric filter turns log lines into an alarm',
  ],

  scene: {
    nodes: [
      { id: 'fn', kind: 'lambda', label: 'checkout', sublabel: 'Lambda function', pos: [0, 4] },
      { id: 'logs', kind: 'cloudwatch', label: 'Log group', sublabel: '/aws/lambda/checkout', pos: [4, 4] },
      { id: 'mf', kind: 'cloudwatch', label: 'checkout-errors', sublabel: 'metric filter', pos: [8, 4] },
      { id: 'alarm', kind: 'cloudwatch', label: 'errors-high', sublabel: 'alarm', pos: [12, 4] },
      { id: 'topic', kind: 'sns', label: 'ops-alerts', sublabel: 'SNS topic', pos: [12, 8] },
      { id: 'dev', kind: 'user', label: 'You', sublabel: 'developer', pos: [4, 8] },
    ],
    edges: [
      { id: 'write', from: 'fn', to: 'logs' },
      { id: 'query', from: 'dev', to: 'logs' },
      { id: 'count', from: 'logs', to: 'mf' },
      { id: 'watch', from: 'mf', to: 'alarm' },
      { id: 'notify', from: 'alarm', to: 'topic' },
      { id: 'page', from: 'topic', to: 'dev' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: '“Checkout failed”, but why?',
      badge: 'setup',
      text:
        'Some customers say checkout failed. You try it yourself, and it works every time. ' +
        'To fix it you need to know what happened on **their** tries: what the function was doing, and what went wrong. That’s what **logs** are for.',
      metrics: [{ id: 'why', label: 'Can you see why', value: 'No', tone: 'bad' }],
      nodes: { fn: 'highlight' },
    },
    {
      // monitoring-cloudwatchlogs (captures logs for all invocations; /aws/lambda/<function-name>; custom logging statements; permissions; AWSLambdaBasicExecutionRole)
      id: 'log-group',
      title: 'Lambda already writes logs',
      badge: 'build',
      text:
        'Lambda automatically captures logs for every invocation of your function and sends them to **Amazon CloudWatch Logs**, into a **log group** named `/aws/lambda/checkout`. ' +
        'Logging statements you add to your code end up there too. ' +
        'One condition: the function’s execution role needs permission to write logs. The `AWSLambdaBasicExecutionRole` managed policy gives it.',
      show: ['logs'],
      nodes: { logs: 'highlight' },
      flows: [{ edge: 'write', kind: 'event', count: 3 }],
    },
    {
      // CloudWatchLogsConcepts (log event: timestamp + raw message; log stream: same source), Working-with-log-groups-and-streams (log group: shared retention, monitoring, access control)
      id: 'events-streams-groups',
      title: 'Events, streams and groups',
      badge: 'build',
      text:
        'Each record is a **log event**: when it happened (a timestamp) and the raw message. ' +
        'A **log stream** is a sequence of log events that share the same source. ' +
        'A **log group** holds log streams that share the same retention, monitoring and access control settings. Settings live on the group.',
      nodes: { logs: 'highlight' },
      flows: [{ edge: 'write', kind: 'event', count: 3 }],
    },
    {
      // AnalyzingLogData (interactively search and analyze), WhatIsCloudWatchLogs (purpose-built query language)
      id: 'insights',
      title: 'Search with Logs Insights',
      badge: 'build',
      text:
        'Reading log lines one by one doesn’t scale. **CloudWatch Logs Insights** lets you interactively search and analyze your logs, with a purpose-built query language. ' +
        'You search the log group for lines with `ERROR` around the times customers mentioned, and there it is: the call to the payment service timed out.',
      metrics: [{ id: 'why', label: 'Can you see why', value: 'Yes: payment timeout', tone: 'good' }],
      show: ['dev'],
      nodes: { dev: 'highlight', logs: 'highlight' },
      flows: [
        { edge: 'query', kind: 'request' },
        { edge: 'query', kind: 'response', delayMs: 1100 },
      ],
    },
    {
      // WhatIsCloudWatchLogs (kept indefinitely, never expire; retention between one day and 10 years)
      id: 'retention',
      title: 'Logs never expire, by default',
      badge: 'build',
      text:
        'By default, logs are kept **indefinitely** and never expire. Every log line from every run piles up, year after year, including ones nobody will ever read. ' +
        'Set a **retention period** on the log group, anywhere from one day to 10 years, so logs are kept as long as you need them and no longer.',
      callout: { type: 'watch-out', text: '“Never expire” is the default for every new log group. Choosing how long to keep logs is your job.' },
      nodes: { logs: 'highlight' },
      flows: [{ edge: 'write', kind: 'event', count: 3 }],
    },
    {
      id: 'break-it',
      title: 'Break it: nobody is reading',
      badge: 'break',
      text:
        'Saturday night, a change to the payment service makes checkout fail again and again. Every error lands in the log group, neatly recorded. ' +
        'But logs only help when someone reads them, and nobody is reading on a Saturday night. You find out on Monday, from customers.',
      metrics: [
        { id: 'why', label: 'Can you see why', value: 'Yes, on Monday', tone: 'warn' },
        { id: 'who', label: 'Who noticed', value: 'Customers', tone: 'bad' },
      ],
      nodes: { fn: 'failed', dev: 'dim' },
      flows: [{ edge: 'write', kind: 'event', count: 3 }],
    },
    {
      // MonitoringLogData (metric filters turn log data into numerical metrics you can graph or alarm on), AlarmThatSendsEmail (alarm → SNS)
      id: 'fix-it',
      title: 'Fix it: a metric filter and an alarm',
      badge: 'fix',
      text:
        'Logs can raise the alarm themselves. A **metric filter** turns log data into a number CloudWatch can graph or alarm on. ' +
        'Yours counts log events that contain `ERROR` and publishes them as the `checkout-errors` metric. ' +
        'An **alarm** watches that metric and notifies the `ops-alerts` SNS topic, which emails you. Now errors on a Saturday night wake someone up.',
      metrics: [
        { id: 'why', label: 'Can you see why', value: 'Yes', tone: 'good' },
        { id: 'who', label: 'Who noticed', value: 'You, first', tone: 'good' },
      ],
      show: ['mf', 'alarm', 'topic'],
      nodes: { fn: 'failed', mf: 'highlight', alarm: 'highlight' },
      flows: [
        { edge: 'write', kind: 'event', count: 2 },
        { edge: 'count', kind: 'event', delayMs: 900 },
        { edge: 'watch', kind: 'event', delayMs: 1700 },
        { edge: 'notify', kind: 'event', delayMs: 2500 },
        { edge: 'page', kind: 'event', delayMs: 3300 },
      ],
    },
    {
      // MonitoringLogData (filters do not retroactively filter data), FilterAndPatternSyntax (filter patterns are case sensitive)
      id: 'traps',
      title: 'Two traps with filters',
      badge: 'problem',
      text:
        'First, filters don’t work backwards. A new metric filter only counts events that happen **after** you create it, so it can’t tell you about last weekend. ' +
        'Second, filter patterns are **case sensitive**. A filter for `ERROR` won’t count a line that says `Error`.',
      callout: { type: 'try-it', text: 'Check how your code writes errors before you write the filter: ERROR, Error, or error?' },
      nodes: { mf: 'highlight' },
      flows: [
        { edge: 'write', kind: 'event', count: 2 },
        { edge: 'count', kind: 'dropped', stopAt: 'mf', delayMs: 900 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'CloudWatch Logs, recapped',
      badge: 'recap',
      text:
        'Lambda sends its logs to a **log group** in CloudWatch Logs. A log group holds **log streams**, and streams hold **log events**. ' +
        'Use **Logs Insights** to search them, and set a **retention period**, because by default logs never expire. ' +
        'To be told about errors, add a **metric filter** and an **alarm** on its metric. Filters only count new events, and they’re case sensitive.',
      metrics: [
        { id: 'why', label: 'Can you see why', value: 'Yes', tone: 'good' },
        { id: 'who', label: 'Who noticed', value: 'You, first', tone: 'good' },
      ],
      flows: [
        { edge: 'write', kind: 'event' },
        { edge: 'count', kind: 'event', delayMs: 900 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'What is Amazon CloudWatch Logs?', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/WhatIsCloudWatchLogs.html' },
    { title: 'Amazon CloudWatch Logs concepts', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatchLogsConcepts.html' },
    { title: 'Working with log groups and log streams', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/Working-with-log-groups-and-streams.html' },
    { title: 'Sending Lambda Event Function logs to CloudWatch Logs', url: 'https://docs.aws.amazon.com/lambda/latest/dg/monitoring-cloudwatchlogs.html' },
    { title: 'Analyzing log data with CloudWatch Logs Insights', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/AnalyzingLogData.html' },
    { title: 'Creating metrics from log events using filters', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/MonitoringLogData.html' },
    { title: 'Filter pattern syntax for metric filters, subscription filters, filter log events, and Live Tail', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/FilterAndPatternSyntax.html' },
    { title: 'Using Amazon CloudWatch alarms', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/AlarmThatSendsEmail.html' },
  ],
};

export default lesson;
