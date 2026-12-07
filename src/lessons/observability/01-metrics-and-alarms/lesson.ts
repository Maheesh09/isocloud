/**
 * Observability lesson 1: Amazon CloudWatch metrics and alarms (EC2 metrics, basic vs detailed
 * monitoring, the CloudWatch agent, alarm settings and states, actions, missing data).
 *
 * Verified against the Amazon CloudWatch User Guide and the Amazon EC2 User Guide on 2026-12-07.
 * Each AWS statement below matches the page noted next to it in `sources`. Re-verify if you change
 * any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Accuracy notes:
 * - The docs don't say outright that a stopped instance sends no metrics. The break step reasons it
 *   out in plain words (a stopped server has no CPU use to report) and relies only on the documented
 *   default: with all data points missing, a `missing` alarm goes to INSUFFICIENT_DATA.
 * - The CloudWatch agent's `mem_used_percent` and `disk_used_percent` are Linux (and macOS) metrics,
 *   so the text says "on Linux".
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): a chevron. Server → metric → alarm run down to the right,
 * then the alarm → topic → on-call person run back down to the left. Narrow, so it fits phones.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'observability',
  slug: 'metrics-and-alarms',
  order: 1,
  title: 'CloudWatch: metrics and alarms',
  summary: 'Hear about trouble before your customers do. Learn metrics, alarm settings and states, and the setting that decides what an alarm does when the data stops.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What a CloudWatch metric is, and what EC2 sends on its own',
    'How period, evaluation periods and datapoints to alarm work',
    'What the three alarm states mean, and what actions can do',
    'Why missing data needs a decision',
  ],

  scene: {
    nodes: [
      { id: 'web', kind: 'ec2', label: 'Web server', sublabel: 'EC2 instance', pos: [0, 0] },
      { id: 'metric', kind: 'cloudwatch', label: 'CPUUtilization', sublabel: 'metric', pos: [4, 0] },
      { id: 'alarm', kind: 'cloudwatch', label: 'cpu-high', sublabel: 'alarm', pos: [8, 0] },
      { id: 'topic', kind: 'sns', label: 'ops-alerts', sublabel: 'SNS topic', pos: [8, 4] },
      { id: 'oncall', kind: 'user', label: 'On-call', sublabel: 'gets the email', pos: [8, 8] },
    ],
    edges: [
      { id: 'send', from: 'web', to: 'metric' },
      { id: 'watch', from: 'metric', to: 'alarm' },
      { id: 'notify', from: 'alarm', to: 'topic' },
      { id: 'page', from: 'topic', to: 'oncall' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Customers noticed first',
      badge: 'setup',
      text:
        'At 3 a.m. the shop’s web server was overloaded and pages took ages to load. Nobody on the team knew until customers wrote in the next morning. ' +
        'You want the opposite: the server tells you when something is wrong, and you hear first.',
      metrics: [{ id: 'who', label: 'Who noticed', value: 'Customers', tone: 'bad' }],
      nodes: { web: 'highlight' },
    },
    {
      // viewing_metrics_with_cloudwatch (EC2 sends metrics; CPUUtilization; AWS/EC2), cloudwatch_concepts (time-ordered data points), manage-detailed-monitoring (5 min free; 1 min)
      id: 'metrics',
      title: 'Metrics arrive on their own',
      badge: 'build',
      text:
        'EC2 sends **metrics** to **Amazon CloudWatch** without you doing anything. A metric is a time-ordered set of data points, like `CPUUtilization`: how much of the CPU the server is using. ' +
        'With **basic monitoring**, most metrics come in 5-minute periods, at no charge. Turn on **detailed monitoring** to get 1-minute periods, for a charge.',
      metrics: [
        { id: 'cpu', label: 'CPU', value: '35%', tone: 'good' },
        { id: 'who', label: 'Who noticed', value: 'Customers', tone: 'bad' },
      ],
      show: ['metric'],
      nodes: { metric: 'highlight' },
      flows: [{ edge: 'send', kind: 'event', count: 3 }],
    },
    {
      // viewing_metrics_with_cloudwatch (default list has no memory or disk space), metrics-collected-by-CloudWatch-agent (mem_used_percent, disk_used_percent; in addition to defaults)
      id: 'agent',
      title: 'Not everything is there',
      badge: 'build',
      text:
        'Look at the list of default EC2 metrics and two things are missing: **memory** use and **disk space** used. CloudWatch sees the server from the outside. ' +
        'To get those, you install the **CloudWatch agent** on the server. On Linux it can collect `mem_used_percent` and `disk_used_percent`, on top of the default metrics.',
      callout: { type: 'watch-out', text: 'A server can run out of memory or disk while its CPU looks calm. If those matter to you, install the agent.' },
      nodes: { web: 'highlight' },
      flows: [{ edge: 'send', kind: 'event', count: 3 }],
    },
    {
      // AlarmThatSendsEmail (watches a single metric), alarm-evaluation (period, evaluation periods, datapoints to alarm; OK / ALARM / INSUFFICIENT_DATA)
      id: 'alarm',
      title: 'An alarm watches the metric',
      badge: 'build',
      text:
        'You create an **alarm** that watches one metric: CPU above **80%**. Three settings decide when it fires. The **period** (5 minutes) makes one data point. ' +
        '**Evaluation periods** (3) is how many recent data points it looks at, and **datapoints to alarm** (3) is how many of those must be over the line. ' +
        'An alarm is always in one of three **states**: `OK` (within the threshold), `ALARM` (outside it), or `INSUFFICIENT_DATA` (not enough data to decide).',
      metrics: [
        { id: 'cpu', label: 'CPU', value: '35%', tone: 'good' },
        { id: 'state', label: 'Alarm', value: 'OK', tone: 'good' },
      ],
      show: ['alarm'],
      nodes: { alarm: 'highlight' },
      flows: [
        { edge: 'send', kind: 'event', count: 2 },
        { edge: 'watch', kind: 'event', delayMs: 900, count: 2 },
      ],
    },
    {
      // AlarmThatSendsEmail (actions: SNS; invokes actions only when the state changes)
      id: 'notify',
      title: 'Tell someone',
      badge: 'build',
      text:
        'An alarm can take **actions**. When `cpu-high` goes to `ALARM`, it sends a notification to the `ops-alerts` **SNS topic**, which emails whoever is on call. ' +
        'Tonight the CPU climbs to 95% and stays there. After three 5-minute periods over 80%, the alarm changes to `ALARM` and the email goes out. ' +
        'An alarm invokes actions only when its state **changes**, so on-call gets one email, not one every 5 minutes.',
      metrics: [
        { id: 'cpu', label: 'CPU', value: '95%', tone: 'bad' },
        { id: 'state', label: 'Alarm', value: 'ALARM', tone: 'bad' },
        { id: 'who', label: 'Who noticed', value: 'On-call', tone: 'good' },
      ],
      show: ['topic', 'oncall'],
      nodes: { alarm: 'highlight', oncall: 'highlight' },
      flows: [
        { edge: 'send', kind: 'event' },
        { edge: 'watch', kind: 'event', delayMs: 800 },
        { edge: 'notify', kind: 'event', delayMs: 1600 },
        { edge: 'page', kind: 'event', delayMs: 2400 },
      ],
    },
    {
      // AlarmThatSendsEmail (EC2 and Auto Scaling actions; Auto Scaling actions repeat once per minute), UsingAlarmActions (stop, terminate, reboot, recover; recover only with StatusCheckFailed_System), status checks (every minute)
      id: 'actions',
      title: 'Alarms can act, too',
      badge: 'build',
      text:
        'Emailing a person is one action. An alarm can also run an **Auto Scaling** action, like adding servers, or an **EC2 action**: stop, terminate, reboot or recover the instance. ' +
        'EC2 runs **status checks** every minute. An alarm on `StatusCheckFailed_System` can **recover** the instance on its own.',
      callout: { type: 'key-idea', text: 'Unlike other actions, an Auto Scaling action repeats once per minute while the alarm stays in its new state.' },
      nodes: { alarm: 'highlight' },
    },
    {
      // alarms-and-missing-data (default "missing": all points missing → INSUFFICIENT_DATA), AlarmThatSendsEmail (actions on state change)
      id: 'break-it',
      title: 'Break it: the server goes quiet',
      badge: 'break',
      text:
        'At 3 a.m. someone stops the web server by mistake, and the shop goes down. A stopped server has no CPU use to report, so **data points stop arriving**. ' +
        'By default an alarm treats missing data as `missing`: when every data point it looks at is missing, it goes to `INSUFFICIENT_DATA`, not `ALARM`. ' +
        'The alarm never changes to `ALARM`, so no email goes out. Customers notice first, again.',
      metrics: [
        { id: 'cpu', label: 'CPU', value: 'No data', tone: 'warn' },
        { id: 'state', label: 'Alarm', value: 'INSUFFICIENT_DATA', tone: 'warn' },
        { id: 'who', label: 'Who noticed', value: 'Customers', tone: 'bad' },
      ],
      nodes: { web: 'failed', metric: 'dim', topic: 'dim', oncall: 'dim' },
    },
    {
      // alarms-and-missing-data (breaching: missing points treated as bad; options notBreaching, breaching, ignore, missing)
      id: 'fix-it',
      title: 'Fix it: decide what silence means',
      badge: 'fix',
      text:
        'Every alarm has a setting for **missing data**: `missing` (the default), `ignore`, `notBreaching` or `breaching`. ' +
        'This server should always be running, so you choose `breaching`: missing data points are treated as bad, as if over the threshold. ' +
        'Now when the server goes quiet, the alarm goes to `ALARM` and on-call gets the email.',
      callout: { type: 'key-idea', text: 'For every alarm, ask two questions: what if the number goes up, and what if the numbers stop?' },
      metrics: [
        { id: 'cpu', label: 'CPU', value: 'No data', tone: 'warn' },
        { id: 'state', label: 'Alarm', value: 'ALARM', tone: 'bad' },
        { id: 'who', label: 'Who noticed', value: 'On-call', tone: 'good' },
      ],
      nodes: { web: 'failed', metric: 'dim', alarm: 'highlight' },
      flows: [
        { edge: 'notify', kind: 'event' },
        { edge: 'page', kind: 'event', delayMs: 800 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Metrics and alarms, recapped',
      badge: 'recap',
      text:
        'EC2 sends **metrics** like `CPUUtilization` to CloudWatch on its own. Memory and disk space need the **CloudWatch agent**. ' +
        'An **alarm** watches one metric, using a **period**, **evaluation periods** and **datapoints to alarm**, and is `OK`, `ALARM` or `INSUFFICIENT_DATA`. ' +
        'When its state changes it can notify an **SNS topic**, scale, or act on the instance. And decide what **missing data** means, or a silent server stays silent.',
      callout: { type: 'try-it', text: 'You want to know if the server is busy for 2 of the last 3 periods, not all 3. Which setting would you change?' },
      metrics: [
        { id: 'cpu', label: 'CPU', value: '35%', tone: 'good' },
        { id: 'state', label: 'Alarm', value: 'OK', tone: 'good' },
        { id: 'who', label: 'Who noticed', value: 'You, first', tone: 'good' },
      ],
      flows: [
        { edge: 'send', kind: 'event' },
        { edge: 'watch', kind: 'event', delayMs: 800 },
      ],
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'Metrics concepts', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch_concepts.html' },
    { title: 'CloudWatch metrics that are available for your instances', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/viewing_metrics_with_cloudwatch.html' },
    { title: 'Manage detailed monitoring for your EC2 instances', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/manage-detailed-monitoring.html' },
    { title: 'Metrics collected by the CloudWatch agent', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/metrics-collected-by-CloudWatch-agent.html' },
    { title: 'Using Amazon CloudWatch alarms', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/AlarmThatSendsEmail.html' },
    { title: 'Alarm evaluation', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-evaluation.html' },
    { title: 'Configuring how CloudWatch alarms treat missing data', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarms-and-missing-data.html' },
    { title: 'Create alarms that stop, terminate, reboot, or recover an instance', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/UsingAlarmActions.html' },
    { title: 'Status checks for Amazon EC2 instances', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/monitoring-system-instance-status-check.html' },
  ],
};

export default lesson;
