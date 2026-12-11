/**
 * Lesson 6: VPC Flow Logs (what a flow log records, where it can be created, publishing to
 * CloudWatch Logs or S3, ACCEPT and REJECT records, and reading two records together to find the
 * network ACL that blocked a reply).
 *
 * Verified against the Amazon VPC User Guide (VPC Flow Logs chapter) on 2026-12-11. Each AWS
 * statement below matches the page noted next to it in `sources`. Re-verify if you change any
 * claim. Voice: plain and human, no em or en dashes.
 *
 * The break and fix follow the ping example in "Flow log record examples" (flow-logs-records-examples):
 * a network ACL that allows ICMP in but not out gives an ACCEPT record for the ping and a REJECT
 * record for the reply; allowing ICMP out gives two ACCEPT records; a security group that denies
 * ICMP in gives a single REJECT record.
 *
 * Deliberately NOT claimed (the docs don't say it): that a REJECT record names the rule or the
 * filter that rejected the traffic. The lesson says the learner has to work it out from the records
 * and from which filter is stateful. It also doesn't say that a single inbound REJECT means the
 * security group: the docs only give the security group case, so step 9 says "check both".
 *
 * Left out on purpose: the version 8 `reject-reason` field (values `BPA` and `EC`, `-` for any other
 * reason). It never names a security group or network ACL rule, so step 6 stays true without it.
 *
 * General networking, not an AWS fact: ping uses ICMP. The cited example treats ping as ICMP traffic
 * and its records show protocol `1`.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The web server block stands for its network interface, which is what a flow log monitors.
 * - Records are drawn as dots from the server to the log group. In AWS the data is collected
 *   outside the path of the traffic and published by the flow log service (step 3 says so).
 * - The reply is drawn on its own edge (`reply`) so it can stop at the network ACL on the way out;
 *   it is the same wire as `ping`.
 * - Addresses are ours (the server is `10.0.1.10` as in lessons 1 and 3); the home address
 *   `203.0.113.12` and the ACCEPT/REJECT pattern come from the docs' example.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): lesson 3's network on one row (gy 1.7), from "You" at
 * home (right) to the web server (left). The log group and the S3 bucket sit in front of the VPC.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'vpc-flow-logs',
  order: 6,
  title: 'See your traffic with VPC Flow Logs',
  summary: 'A ping goes unanswered and you can’t see why. Turn on a flow log, read its ACCEPT and REJECT records, and find the filter that blocked the reply.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What a flow log records, and what you can create one for',
    'Where flow logs can send their records',
    'What ACCEPT and REJECT mean in a record',
    'How to read ACCEPT and REJECT records together to narrow down what blocked traffic',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [10.8, 5] },
      {
        id: 'subnet',
        kind: 'subnet',
        label: 'Subnet',
        sublabel: '10.0.1.0/24',
        pos: [1.2, 0.8],
        size: [7.6, 3.4],
        parent: 'vpc',
      },
      { id: 'ec2', kind: 'ec2', label: 'Web server', sublabel: '10.0.1.10', pos: [2.8, 1.7], parent: 'subnet' },
      { id: 'sg', kind: 'sg', label: 'Security group', pos: [5.2, 1.7], parent: 'subnet' },
      { id: 'nacl', kind: 'nacl', label: 'Network ACL', pos: [7.6, 1.7], parent: 'subnet' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [9.4, 1.7], parent: 'vpc' },
      { id: 'home', kind: 'user', label: 'You', sublabel: '203.0.113.12', pos: [13.2, 1.7] },
      { id: 'logs', kind: 'cloudwatch', label: 'Log group', sublabel: 'CloudWatch Logs', pos: [2.8, 7.5] },
      { id: 's3', kind: 's3', label: 'S3 bucket', sublabel: 'another option', pos: [6.8, 7.5] },
    ],
    edges: [
      { id: 'ping', from: 'home', to: 'ec2', via: ['igw', 'nacl', 'sg'] },
      // The reply on its own, so it can be stopped at the network ACL on the way out.
      { id: 'reply', from: 'ec2', to: 'home', via: ['sg', 'nacl', 'igw'] },
      { id: 'log', from: 'ec2', to: 'logs' },
    ],
  },

  steps: [
    {
      // flow-logs-records-examples (ping, ICMP allowed by the security group and network ACL)
      id: 'the-goal',
      title: 'A server that answers',
      badge: 'setup',
      text:
        'Here’s the web server from lessons 1 and 3, in its public subnet. To check it’s alive, you **ping** it from your computer at home, `203.0.113.12`. ' +
        'Ping uses a protocol called **ICMP**. We’ve added a security group rule that allows ICMP in, the network ACL allows ICMP in and out, and the server answers every ping.',
      callout: { type: 'key-idea', text: 'Watch the two dots: your ping going in, and the server’s reply coming back out.' },
      metrics: [
        { id: 'reply', label: 'Ping replies', value: 'Yes', tone: 'good' },
        { id: 'where', label: 'Blocked at', value: 'Nowhere' },
      ],
      flows: [
        { edge: 'ping', kind: 'request' },
        { edge: 'ping', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // flow-logs-records-examples (network ACL allows inbound ICMP but not outbound; the reply is dropped)
      id: 'break-it',
      title: 'Break it: the replies stop',
      badge: 'break',
      text:
        'A teammate tidies up the network ACL. The new one still allows ICMP **in**, but has no rule that lets it **out**. ' +
        'Now your pings get no answer. From home, all you see is silence. Is it the security group? The network ACL? The server itself? ' +
        'You can’t see inside the VPC, so you can’t tell. You need a record of what happened to the traffic.',
      metrics: [
        { id: 'reply', label: 'Ping replies', value: 'No', tone: 'bad' },
        { id: 'where', label: 'Blocked at', value: 'Unknown', tone: 'warn' },
      ],
      flows: [
        { edge: 'ping', kind: 'request' },
        { edge: 'reply', kind: 'blocked', stopAt: 'nacl', delayMs: 1600 },
      ],
    },
    {
      // flow-logs (captures IP traffic to and from network interfaces; outside the path of traffic),
      // flow-logs-basics (VPC, subnet or network interface; every interface monitored; several minutes; not real-time)
      id: 'flow-log',
      title: 'Turn on a flow log',
      badge: 'build',
      text:
        '**VPC Flow Logs** captures information about the IP traffic going to and from the **network interfaces** in your VPC. ' +
        'You can create a flow log for a VPC, a subnet or one network interface. We create one for the whole VPC, so every network interface in it is monitored, including the web server’s. ' +
        'The data is collected outside the path of your traffic, so it doesn’t slow anything down.',
      callout: {
        type: 'watch-out',
        text: 'Records don’t appear instantly. A new flow log can take several minutes to start publishing, and flow logs don’t capture real-time streams.',
      },
      nodes: { vpc: 'highlight', ec2: 'highlight' },
      flows: [
        { edge: 'ping', kind: 'request' },
        { edge: 'reply', kind: 'blocked', stopAt: 'nacl', delayMs: 1600 },
      ],
    },
    {
      // flow-logs (CloudWatch Logs, S3 or Data Firehose; vended logs charges), flow-logs-cwl (log group; a log stream per
      // network interface), flow-logs-iam-role (role that vpc-flow-logs.amazonaws.com assumes), flow-logs-s3 (log files in a bucket)
      id: 'destination',
      title: 'Where the records go',
      badge: 'build',
      text:
        'A flow log publishes its records to **CloudWatch Logs**, **Amazon S3** or **Amazon Data Firehose**. We pick CloudWatch Logs. ' +
        'Records go into a **log group**, and each network interface gets its own **log stream** in it. ' +
        'For this, the flow log needs an **IAM role** that the `vpc-flow-logs.amazonaws.com` service can use to write to the log group. ' +
        'With S3, records are stored as log files in a bucket you choose.',
      callout: { type: 'watch-out', text: 'Flow logs aren’t free: data ingestion and archival charges for vended logs apply when you publish them.' },
      metrics: [
        { id: 'reply', label: 'Ping replies', value: 'No', tone: 'bad' },
        { id: 'where', label: 'Blocked at', value: 'Unknown', tone: 'warn' },
      ],
      show: ['logs', 's3'],
      nodes: { logs: 'highlight', s3: 'dim' },
      flows: [{ edge: 'log', kind: 'event', count: 3 }],
    },
    {
      // flow-log-records (one flow per network interface per aggregation interval; 10 minutes default, 1 minute option;
      // default format fields), flow-logs-limitations (traffic that isn't logged)
      id: 'record',
      title: 'Read one record',
      badge: 'build',
      text:
        'Each **flow log record** describes one flow of traffic on one network interface, during a window called the **aggregation interval**. By default that’s up to 10 minutes, or you can choose 1 minute. On Nitro-based instances it’s always 1 minute or less. ' +
        'The default format is one line of fields separated by spaces. The ones you’ll use most: `srcaddr` and `dstaddr` (where the traffic came from and went to), `dstport`, `protocol` (a number: ICMP is `1`), and `action`.',
      callout: {
        type: 'watch-out',
        text: 'Flow logs don’t capture all IP traffic. For example, traffic to the Amazon DNS server and to `169.254.169.254` for instance metadata isn’t logged.',
      },
      nodes: { logs: 'highlight' },
      flows: [{ edge: 'log', kind: 'event', count: 2 }],
    },
    {
      // flow-log-records (action: ACCEPT, REJECT and its causes)
      id: 'accept-reject',
      title: 'ACCEPT or REJECT',
      badge: 'build',
      text:
        'The `action` field says what happened. `ACCEPT` means the traffic was accepted. ' +
        '`REJECT` means it was rejected, for example because the security groups or network ACLs didn’t allow it. ' +
        'A REJECT record tells you **that** something stopped the traffic, not **which rule** did. To work that out, you read the records together.',
      callout: {
        type: 'watch-out',
        text: 'A REJECT can also mean packets arrived after the connection was closed. Not every REJECT is a broken rule.',
      },
      nodes: { logs: 'highlight' },
      flows: [{ edge: 'log', kind: 'event', count: 2 }],
    },
    {
      // flow-logs-records-examples (ACCEPT record for the ping, REJECT record for the reply; security groups are
      // stateful, network ACLs stateless), search-flow-log-records-cwl (filter pattern for REJECT)
      id: 'the-clue',
      title: 'Two records tell the story',
      badge: 'problem',
      text:
        'A few minutes later you ping again, then search the log group for `203.0.113.12`. Two records turn up. The first goes from `203.0.113.12` to `10.0.1.10`, protocol `1` (ICMP), `ACCEPT`: your ping got in. ' +
        'The second goes back from `10.0.1.10` to you, and says `REJECT`: the reply was stopped on its way out. ' +
        'Security groups are **stateful**, so they always let replies to allowed traffic out. That leaves the **network ACL**.',
      callout: {
        type: 'try-it',
        text: 'In the CloudWatch Logs console you can filter the log group’s records by field, for example to show only records where `action = REJECT`.',
      },
      metrics: [
        { id: 'reply', label: 'Ping replies', value: 'No', tone: 'bad' },
        { id: 'where', label: 'Blocked at', value: 'Network ACL (out)', tone: 'bad' },
      ],
      nodes: { nacl: 'blocked', logs: 'highlight' },
      flows: [
        { edge: 'ping', kind: 'request' },
        { edge: 'reply', kind: 'blocked', stopAt: 'nacl', delayMs: 1600 },
        { edge: 'log', kind: 'event', count: 2, delayMs: 2400 },
      ],
    },
    {
      // flow-logs-records-examples (network ACLs are stateless; allowing outbound ICMP gives two ACCEPT records)
      id: 'fix-it',
      title: 'Fix it: let the reply out',
      badge: 'fix',
      text:
        'Network ACLs are **stateless**: a reply isn’t let out just because its request was let in. ' +
        'So you add an **outbound** rule to the network ACL that allows ICMP. Your pings get answers again. ' +
        'The flow log now shows **two ACCEPT records**: one for your ping and one for the reply.',
      metrics: [
        { id: 'reply', label: 'Ping replies', value: 'Yes', tone: 'good' },
        { id: 'where', label: 'Blocked at', value: 'Nowhere', tone: 'good' },
      ],
      nodes: { nacl: 'highlight' },
      flows: [
        { edge: 'ping', kind: 'request' },
        { edge: 'ping', kind: 'response', delayMs: 1600 },
        { edge: 'log', kind: 'event', count: 2, delayMs: 2400 },
      ],
    },
    {
      // flow-logs-records-examples (security group denies inbound ICMP: a single REJECT record)
      id: 'other-pattern',
      title: 'One REJECT on the way in',
      badge: 'problem',
      text:
        'Records look different when traffic is stopped **on the way in**. Say the security group didn’t allow ICMP in. ' +
        'Then your ping never reaches the server, and the flow log shows a **single REJECT record**, for the incoming ping. ' +
        'No reply is ever sent, so there’s no second record. ' +
        'A single REJECT tells you the traffic was stopped coming in, not which filter did it, so check the inbound rules of both.',
      callout: {
        type: 'key-idea',
        text: 'ACCEPT in, then REJECT for the reply: the reply was blocked on the way out, which points to a network ACL. One REJECT on the way in: the traffic never reached the server, so check the inbound rules of the security group and the network ACL.',
      },
      metrics: [
        { id: 'reply', label: 'Ping replies', value: 'No', tone: 'bad' },
        { id: 'where', label: 'Blocked at', value: 'On the way in', tone: 'bad' },
      ],
      nodes: { sg: 'blocked', logs: 'highlight' },
      flows: [
        { edge: 'ping', kind: 'blocked', stopAt: 'sg' },
        { edge: 'log', kind: 'event', delayMs: 1600 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Flow logs, recapped',
      badge: 'recap',
      text:
        '**VPC Flow Logs** records the IP traffic going to and from network interfaces, for a VPC, a subnet or one interface. ' +
        'Records go to **CloudWatch Logs**, **S3** or **Data Firehose**. Each one shows where a flow came from, where it went, and whether it was `ACCEPT` or `REJECT`. ' +
        'Read them together: an accepted request with a rejected reply points to a stateless **network ACL**. A single REJECT means the traffic never got in.',
      callout: { type: 'try-it', text: 'Go back to step 7 and follow the ping and its reply: one gets in, one bounces off the network ACL on its way out.' },
      metrics: [
        { id: 'reply', label: 'Ping replies', value: 'Yes', tone: 'good' },
        { id: 'where', label: 'Blocked at', value: 'Nowhere', tone: 'good' },
      ],
      flows: [
        { edge: 'ping', kind: 'request' },
        { edge: 'ping', kind: 'response', delayMs: 1600 },
        { edge: 'log', kind: 'event', count: 2, delayMs: 2400 },
      ],
    },
  ],

  // All read and checked on 2026-12-11.
  sources: [
    { title: 'Logging IP traffic using VPC Flow Logs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html' },
    { title: 'Flow logs basics', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-basics.html' },
    { title: 'Flow log records', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-log-records.html' },
    { title: 'Flow log record examples', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-records-examples.html' },
    { title: 'Flow log limitations', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-limitations.html' },
    { title: 'Publish flow logs to CloudWatch Logs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-cwl.html' },
    { title: 'IAM role for publishing flow logs to CloudWatch Logs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-iam-role.html' },
    { title: 'Create a flow log that publishes to CloudWatch Logs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-cwl-create-flow-log.html' },
    { title: 'Search flow log records', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/search-flow-log-records-cwl.html' },
    { title: 'Publish flow logs to Amazon S3', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-s3.html' },
  ],
};

export default lesson;
