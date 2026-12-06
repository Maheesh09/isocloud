/**
 * Cloud basics lesson 3: How you pay (pay as you go, the Free Tier, what keeps charging, billing
 * alarms and budgets).
 *
 * Verified on 2026-12-06 against the How AWS Pricing Works whitepaper (key principles; marked historical,
 * so only its long-standing principles are used), the AWS overview whitepaper, the Billing guide's
 * Free Tier pages, the EC2 and Elastic IP docs, the CloudWatch billing alarm guide and the AWS Budgets guide.
 * Each AWS statement below matches the page noted next to it in `sources`. Re-verify if you change
 * any claim, especially the Free Tier numbers, which AWS changes from time to time.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Dollar amounts on the cards are illustrative, not real prices.
 * - The billing alarm is drawn as one CloudWatch block that sends a dot to you.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): a Region plate with an instance, its volume and a NAT
 * gateway; the internet to the right of the instance's row; the alarm and you on a row in front.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'cloud-basics',
  slug: 'how-you-pay',
  order: 3,
  title: 'How you pay for AWS',
  summary: 'Pay only for what you use, sounds simple. See what quietly keeps charging, and how to get warned before the bill does.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'What pay as you go means',
    'What the Free Tier gives a new account',
    'Which things still cost money when you’re not using them',
    'How a billing alarm and a budget warn you',
  ],

  scene: {
    nodes: [
      { id: 'region', kind: 'region', label: 'Region', sublabel: 'us-east-1', pos: [0, 0], size: [10.4, 6.2] },
      { id: 'ec2', kind: 'ec2', label: 'Web server', sublabel: 'EC2', pos: [3.2, 1.6], parent: 'region' },
      { id: 'ebs', kind: 'ebs', label: 'EBS volume', sublabel: 'storage', pos: [3.2, 4.4], parent: 'region' },
      { id: 'natgw', kind: 'natgw', label: 'NAT gateway', sublabel: 'test setup', pos: [6.8, 4.4], parent: 'region' },
      { id: 'internet', kind: 'internet', label: 'Internet', sublabel: 'downloads', pos: [14, 1.6] },
      { id: 'cw', kind: 'cloudwatch', label: 'Billing alarm', sublabel: 'EstimatedCharges', pos: [7.4, 9.4] },
      { id: 'you', kind: 'user', label: 'You', sublabel: 'email', pos: [12.6, 9.4] },
    ],
    edges: [
      { id: 'out', from: 'ec2', to: 'internet' },
      { id: 'alert', from: 'cw', to: 'you' },
    ],
  },

  steps: [
    {
      // key-principles, six-advantages-of-cloud-computing
      id: 'the-goal',
      title: 'No upfront cost',
      badge: 'setup',
      text:
        'With AWS you don’t buy servers up front. You use **pay as you go** pricing: you pay only for what you use, for as long as you use it, with no long-term commitment or upfront payment. ' +
        'That’s great when you’re small. But it also means anything you leave running keeps adding to the bill, whether you remember it or not.',
      callout: { type: 'key-idea', text: 'Watch the cards: this month’s bill so far, and what’s adding to it.' },
      metrics: [
        { id: 'bill', label: 'This month so far', value: '$0', tone: 'good' },
        { id: 'what', label: 'Charging now', value: 'Nothing' },
      ],
    },
    {
      // free-tier-plans, free-tier
      id: 'free-tier',
      title: 'Starting out: the Free Tier',
      badge: 'build',
      text:
        'A new account on the **Free plan** gets **$100 in credits** straight away, and can earn up to $100 more by trying out key services. ' +
        'You aren’t charged while you’re on the Free plan. It ends after **six months** or when the credits are used up, whichever comes first. On the **Paid plan**, you pay for anything beyond your credits. ' +
        'Some services also have **always free** amounts each month, on both plans.',
      callout: {
        type: 'watch-out',
        text: 'When a Free plan ends, the account closes and you lose access to your resources. AWS keeps your content for 90 days, so upgrade in time if you want to keep it.',
      },
    },
    {
      // ec2-instance-lifecycle (per second billing, EBS charges)
      id: 'compute',
      title: 'Servers: by the second',
      badge: 'build',
      text:
        'You launch a web server. An EC2 instance is billed **per second** while it’s running, with a one minute minimum. ' +
        'Its EBS volume is charged for the storage it holds. Both go on the same monthly bill.',
      metrics: [
        { id: 'bill', label: 'This month so far', value: '$4', tone: 'good' },
        { id: 'what', label: 'Charging now', value: 'Instance, volume' },
      ],
      show: ['ec2', 'ebs'],
      nodes: { ec2: 'highlight', ebs: 'highlight' },
    },
    {
      // key-principles (inbound usually free, outbound charged)
      id: 'data-out',
      title: 'Data going out',
      badge: 'build',
      text:
        'Visitors download files from your server. Data coming **in** to AWS is free in most cases. Data going **out**, for example to the internet, is charged. ' +
        'AWS adds up the outbound data from all your services and charges it at the outbound data transfer rate.',
      metrics: [
        { id: 'bill', label: 'This month so far', value: '$6', tone: 'good' },
        { id: 'what', label: 'Charging now', value: 'Instance, volume, data out' },
      ],
      nodes: { internet: 'highlight' },
      flows: [{ edge: 'out', kind: 'response', count: 3 }],
    },
    {
      // ec2-instance-lifecycle (stopped: EBS still charged), elastic-ip-addresses-eip, nat-gateway-pricing
      id: 'break-it',
      title: 'Break it: forgotten things',
      badge: 'break',
      text:
        'For a test you also made a **NAT gateway**, then forgot about it. And on Friday you stop the server and go home, thinking the bill stops too. It doesn’t. ' +
        'A stopped instance isn’t charged, but its **EBS volume** still is. The NAT gateway is charged for **every hour** it’s available. ' +
        'And an **Elastic IP address** costs money even when it isn’t attached to anything.',
      callout: { type: 'watch-out', text: 'Stopping isn’t deleting. Things you’re not using still cost money until you delete them.' },
      metrics: [
        { id: 'bill', label: 'This month so far', value: '$48', tone: 'bad' },
        { id: 'what', label: 'Charging now', value: 'Volume, NAT gateway', tone: 'bad' },
      ],
      show: ['natgw'],
      nodes: { ec2: 'dim', ebs: 'failed', natgw: 'failed' },
    },
    {
      // monitor_estimated_charges_with_cloudwatch
      id: 'billing-alarm',
      title: 'Fix it: a billing alarm',
      badge: 'fix',
      text:
        'You set up a **CloudWatch billing alarm**. First you turn on billing alerts, then you create an alarm on the `EstimatedCharges` metric, for example at $20. ' +
        'Billing data lives in the **US East (N. Virginia)** Region and covers your charges worldwide. ' +
        'When your charges so far pass $20, you get an email.',
      callout: { type: 'watch-out', text: 'This alarm looks at what you’ve already spent this month. It doesn’t guess where your bill is heading.' },
      metrics: [
        { id: 'bill', label: 'This month so far', value: '$48', tone: 'bad' },
        { id: 'what', label: 'Charging now', value: 'Volume, NAT gateway', tone: 'bad' },
      ],
      show: ['cw', 'you'],
      nodes: { cw: 'highlight', you: 'highlight', ebs: 'failed', natgw: 'failed', ec2: 'dim' },
      flows: [{ edge: 'alert', kind: 'event' }],
    },
    {
      // budgets-managing-costs
      id: 'budgets',
      title: 'A budget that looks ahead',
      badge: 'build',
      text:
        '**AWS Budgets** can do more. You set a monthly budget, and it warns you when your costs **pass** it, or when they’re **forecast** to pass it. So you hear early. ' +
        'Budget actions can go further, for example by applying an IAM policy that stops anyone creating new resources.',
      callout: { type: 'watch-out', text: 'Alerts can arrive a while after the charge happens. Treat them as an early warning, not a hard stop.' },
      nodes: { cw: 'highlight', ec2: 'dim', ebs: 'failed', natgw: 'failed' },
      flows: [{ edge: 'alert', kind: 'event' }],
    },
    {
      // ec2-instance-lifecycle, preserving-volumes-on-termination, elastic-ip-addresses-eip
      id: 'clean-up',
      title: 'Fix it: clean up',
      badge: 'fix',
      text:
        'The alarm did its job, so you clean up. You delete the NAT gateway, release the Elastic IP address, and terminate the test server, which removes its volume too. ' +
        'Now nothing is charging. Next time you build something to try out, delete it when you’re done.',
      metrics: [
        { id: 'bill', label: 'This month so far', value: '$48 (stops growing)', tone: 'good' },
        { id: 'what', label: 'Charging now', value: 'Nothing', tone: 'good' },
      ],
      nodes: { ec2: 'hidden', ebs: 'hidden', natgw: 'hidden' },
    },
    {
      // all sources
      id: 'recap',
      title: 'Paying for AWS, recapped',
      badge: 'recap',
      text:
        'You **pay as you go**: servers by the second while they run, storage while it exists, and data sent out to the internet. ' +
        'Things you’ve stopped or forgotten can **keep charging** until you delete them. ' +
        'Set up a **billing alarm** or an **AWS Budget** on day one, so you hear about surprises early.',
      callout: { type: 'try-it', text: 'Go back to step 5 and look at the cards. Which of those charges would you have noticed without an alarm?' },
      nodes: { ec2: 'hidden', ebs: 'hidden', natgw: 'hidden' },
      flows: [{ edge: 'alert', kind: 'event' }],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'How AWS Pricing Works: key principles', url: 'https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/key-principles.html' },
    { title: 'Six advantages of cloud computing', url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html' },
    { title: 'Choosing an AWS Free Tier plan', url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html' },
    { title: 'Using the AWS Free Tier', url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html' },
    { title: 'Preserve data when an instance is terminated', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/preserving-volumes-on-termination.html' },
    { title: 'Amazon EC2 instance state changes', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html' },
    { title: 'Elastic IP addresses', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/elastic-ip-addresses-eip.html' },
    { title: 'NAT gateway pricing', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html' },
    { title: 'Create a billing alarm to monitor your estimated AWS charges', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/monitor_estimated_charges_with_cloudwatch.html' },
    { title: 'Managing your costs with AWS Budgets', url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html' },
  ],
};

export default lesson;
