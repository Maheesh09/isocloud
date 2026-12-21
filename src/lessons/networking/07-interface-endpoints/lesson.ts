/**
 * Lesson 7: Private access to AWS services with interface endpoints (interface vs gateway
 * endpoints, the endpoint network interface in your subnet, private DNS, the security group on the
 * endpoint, one subnet per Availability Zone, and reaching an AWS service with no NAT gateway).
 *
 * Verified against the AWS PrivateLink Guide, the Amazon VPC User Guide and the Amazon SQS
 * Developer Guide on 2026-12-21. Each AWS statement below matches the page noted next to it in
 * `sources`. Re-verify if you change any claim. Voice: plain and human, no em or en dashes.
 *
 * The example follows the SQS tutorial (sqs-sending-messages-from-vpc): an EC2 instance in a VPC
 * with no way out can't send to SQS; after an interface endpoint for `com.amazonaws.us-east-2.sqs`
 * is added, the send succeeds, and the instance still can't reach other AWS services or the internet.
 *
 * Deliberately NOT claimed (the docs don't say it): how long a blocked request takes to fail, or
 * the exact error the app sees. The text only says the message doesn't get through.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - "No way out" (steps 1 and 2) is drawn as the dot fading at the app server, as in lessons 2 and 5.
 * - The endpoint network interface is drawn as one block. Step 3 says it is a network interface
 *   in the subnet, with a private IP address from that subnet.
 * - The endpoint's security group is drawn as a block in front of the endpoint network interface.
 *   In AWS it is attached to the network interface; step 5 says so.
 * - The DNS lookup is drawn as a dot to the Route 53 Resolver and back. The hidden private hosted
 *   zone that holds the record isn't drawn; step 4 describes it.
 * - The link from the endpoint to SQS is drawn as a plain line to the queue outside the VPC.
 * - Addresses (`10.0.1.25`, `10.0.2.25`) are ours. AWS picks them from the subnet's range unless
 *   you choose them.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 2.2) from the app server through the
 * endpoint's security group and the endpoint network interface to the SQS queue outside the VPC.
 * A second subnet in another Availability Zone sits in front (shown in step 8), and the Route 53
 * Resolver sits at the front of the VPC (shown in step 4).
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'networking',
  slug: 'interface-endpoints',
  order: 7,
  title: 'Private access with interface endpoints',
  summary: 'A server with no internet needs to reach an AWS service. Put an interface endpoint in your subnet, let DNS find it, and open its security group.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'How an interface endpoint differs from a gateway endpoint',
    'What the endpoint network interface in your subnet is',
    'How private DNS sends the usual service name to the endpoint',
    'Why the endpoint’s security group must allow your traffic in',
    'Why you need no NAT gateway, and what the endpoint can’t reach',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [11.6, 10] },
      { id: 'suba', kind: 'subnet', label: 'Private subnet', sublabel: '10.0.1.0/24 · us-east-2a', pos: [1.2, 0.8], size: [9.0, 3.2], parent: 'vpc' },
      { id: 'app', kind: 'ec2', label: 'App server', sublabel: '10.0.1.10', pos: [4.0, 2.2], parent: 'suba' },
      { id: 'sg', kind: 'sg', label: 'Endpoint SG', sublabel: 'security group', pos: [6.3, 2.2], parent: 'suba' },
      { id: 'vpce', kind: 'endpoint', label: 'Endpoint interface', sublabel: '10.0.1.25', pos: [8.6, 2.2], parent: 'suba' },
      { id: 'subb', kind: 'subnet', label: 'Private subnet', sublabel: '10.0.2.0/24 · us-east-2b', pos: [1.2, 4.8], size: [9.0, 2.8], parent: 'vpc' },
      { id: 'vpceb', kind: 'endpoint', label: 'Endpoint interface', sublabel: '10.0.2.25', pos: [8.6, 6.0], parent: 'subb' },
      { id: 'resolver', kind: 'dns', label: 'Route 53 Resolver', sublabel: 'VPC DNS', pos: [4.0, 8.8], parent: 'vpc' },
      { id: 'sqs', kind: 'sqs', label: 'orders', sublabel: 'SQS queue', pos: [14.6, 2.2] },
    ],
    edges: [
      // App server to the queue (skips the security group and endpoint until they are shown).
      { id: 'send', from: 'app', to: 'sqs', via: ['sg', 'vpce'] },
      // The DNS lookup for sqs.us-east-2.amazonaws.com.
      { id: 'lookup', from: 'app', to: 'resolver' },
    ],
  },

  steps: [
    {
      // sqs-sending-messages-from-vpc (instance that doesn't allow outbound traffic; the send fails)
      id: 'the-goal',
      title: 'A private server needs SQS',
      badge: 'setup',
      text:
        'Your app server lives in a **private subnet**. The VPC has no internet gateway and no NAT gateway, on purpose. ' +
        'The app needs to send order messages to an **SQS queue** (a hosted message queue) called `orders`. ' +
        'It tries, and the send fails. The message never leaves the VPC.',
      callout: { type: 'key-idea', text: 'Watch the dot. It fades at the app server because there’s no way out.' },
      metrics: [
        { id: 'sent', label: 'Messages sent', value: 'No', tone: 'bad' },
        { id: 'internet', label: 'Internet access', value: 'None' },
      ],
      flows: [{ edge: 'send', kind: 'dropped', stopAt: 'app' }],
    },
    {
      // privatelink-access-aws-services (default service endpoints are public; need an internet gateway), nat-gateway-pricing (hours and gigabytes), gateway-endpoints (S3 and DynamoDB only)
      id: 'why',
      title: 'Why SQS is out of reach',
      badge: 'problem',
      text:
        'The usual SQS address, `sqs.us-east-2.amazonaws.com`, is a **public** endpoint. Normally your VPC needs an internet gateway to reach it. ' +
        'You could add a NAT gateway and an internet gateway, as in lesson 2, but you pay for every hour the NAT gateway runs and every gigabyte it handles. ' +
        'And the gateway endpoint from lesson 5 won’t help: it only works for S3 and DynamoDB.',
      metrics: [
        { id: 'sent', label: 'Messages sent', value: 'No', tone: 'bad' },
        { id: 'internet', label: 'Internet access', value: 'None' },
      ],
      nodes: { app: 'highlight', sqs: 'highlight' },
      flows: [{ edge: 'send', kind: 'dropped', stopAt: 'app' }],
    },
    {
      // create-interface-endpoint (endpoint network interface per subnet; private IP from the subnet; requester-managed), concepts (interface endpoint; resolved using DNS), aws-services-privatelink-support (com.amazonaws.region.sqs), what-is-privatelink (no internet gateway, NAT device or public IP)
      id: 'interface-endpoint',
      title: 'An interface endpoint in your subnet',
      badge: 'build',
      text:
        'You create an **interface endpoint** for the service `com.amazonaws.us-east-2.sqs`. It uses **AWS PrivateLink**, which connects your VPC to the service with no internet gateway, NAT device or public IP address. ' +
        'In the subnet you pick, AWS creates an **endpoint network interface** and gives it a private address from that subnet, here `10.0.1.25`. ' +
        'You can see it in your account, but you can’t manage it yourself.',
      callout: { type: 'key-idea', text: 'The service now has a doorway **inside your subnet**, with a private address like any other.' },
      show: ['vpce'],
      nodes: { vpce: 'highlight' },
    },
    {
      // privatelink-access-aws-services (private DNS; hidden AWS-managed private hosted zone; DNS hostnames and DNS resolution; Route 53 Resolver), create-interface-endpoint (Enable DNS name selected by default for services other than S3), sqs-internetwork-traffic-privacy (must enable private DNS)
      id: 'private-dns',
      title: 'Private DNS finds the endpoint',
      badge: 'build',
      text:
        'How does the app find it? With **private DNS**, which is on by default for SQS (and SQS needs it). ' +
        'AWS creates a hidden **private hosted zone** for your VPC. When the app asks the VPC’s DNS server, the **Route 53 Resolver**, for `sqs.us-east-2.amazonaws.com`, the answer is now `10.0.1.25`. ' +
        'Your code keeps using the usual name and doesn’t change. Your VPC needs **DNS hostnames** and **DNS resolution** turned on.',
      callout: { type: 'key-idea', text: 'Same name, private answer. Inside your VPC, the public name now points at the endpoint.' },
      metrics: [
        { id: 'sent', label: 'Messages sent', value: 'Not yet', tone: 'warn' },
        { id: 'dns', label: 'SQS name resolves to', value: '10.0.1.25' },
      ],
      show: ['resolver'],
      nodes: { resolver: 'highlight' },
      flows: [
        { edge: 'lookup', kind: 'request' },
        { edge: 'lookup', kind: 'response', delayMs: 1300 },
      ],
    },
    {
      // create-interface-endpoint (default security group associated by default; must allow inbound HTTPS; no ping), default-security-group (inbound only from the same security group)
      id: 'break-it',
      title: 'Break it: the default security group',
      badge: 'break',
      text:
        'The app sends its message to `10.0.1.25`, and it still doesn’t get through. ' +
        'The endpoint network interface has a **security group**, and when you created the endpoint you kept the default: the VPC’s **default security group**. ' +
        'Its inbound rule only allows traffic from resources in that same group. The app server isn’t in it, so its request is stopped at the endpoint.',
      callout: { type: 'watch-out', text: 'Don’t test an interface endpoint with `ping`. It never answers ping requests, even when it works. Use a tool like `nc` instead.' },
      metrics: [
        { id: 'sent', label: 'Messages sent', value: 'No', tone: 'bad' },
        { id: 'stop', label: 'Stops at', value: 'Endpoint SG', tone: 'bad' },
      ],
      show: ['sg'],
      nodes: { sg: 'blocked' },
      flows: [{ edge: 'send', kind: 'blocked', stopAt: 'sg' }],
    },
    {
      // create-interface-endpoint (security group must allow inbound HTTPS; network ACL must allow traffic to the endpoint network interfaces), sqs-internetwork-traffic-privacy (HTTPS endpoints only), sqs-sending-messages-from-vpc (send succeeds)
      id: 'fix-it',
      title: 'Fix it: allow HTTPS in',
      badge: 'fix',
      text:
        'From a VPC, SQS works over **HTTPS** only. So you give the endpoint its own security group, with one inbound rule: allow HTTPS (port `443`) from your VPC, `10.0.0.0/16`. ' +
        'The app sends again. The message goes to the endpoint network interface and on to SQS, and the reply comes back the same way. Nothing touched the internet.',
      callout: { type: 'watch-out', text: 'If your subnet has a custom network ACL, it must also allow traffic between your servers and the endpoint network interfaces.' },
      metrics: [
        { id: 'sent', label: 'Messages sent', value: 'Yes', tone: 'good' },
        { id: 'internet', label: 'Internet access', value: 'None' },
      ],
      nodes: { sg: 'highlight', vpce: 'highlight' },
      flows: [
        { edge: 'send', kind: 'request' },
        { edge: 'send', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // gateway-endpoints (S3 and DynamoDB; route table target with prefix list; don't use PrivateLink; no additional charge), concepts (interface endpoints resolved using DNS), create-interface-endpoint (hourly usage and data processing), vpc-endpoints-s3 (gateway endpoints: no on-premises, peered VPCs in other Regions or transit gateway; interface endpoint at additional cost)
      id: 'two-kinds',
      title: 'Interface vs gateway endpoints',
      badge: 'build',
      text:
        'A **gateway endpoint** is a **route table target**: a route sends the service’s prefix list to it. It only serves S3 and DynamoDB, doesn’t use PrivateLink, and costs nothing extra. ' +
        'An **interface endpoint** is a **network interface** in your subnet, reached through **DNS**. It serves many AWS services, and you pay for each hour and for the data it processes. ' +
        'S3 offers both. For S3 from your own data center (on premises), or from a peered VPC in another Region, you need the interface kind.',
      nodes: { vpce: 'highlight' },
      flows: [
        { edge: 'send', kind: 'request' },
        { edge: 'send', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // create-interface-endpoint (one subnet per Availability Zone), privatelink-access-aws-services (endpoint network interface per subnet; IPs don't change; at least two Availability Zones; private DNS; Regional DNS name)
      id: 'two-azs',
      title: 'One subnet per Availability Zone',
      badge: 'build',
      text:
        'You can pick **up to one subnet in each Availability Zone**, and each gets its own endpoint network interface. Their addresses won’t change for the life of the endpoint. ' +
        'For production, AWS recommends **at least two Availability Zones**, with your servers in those zones, private DNS turned on, and your code using the usual Regional name. ' +
        'Here we add a second subnet for the endpoint, in `us-east-2b`, and a second interface appears at `10.0.2.25`.',
      show: ['subb', 'vpceb'],
      nodes: { vpceb: 'highlight', vpce: 'highlight' },
      flows: [
        { edge: 'send', kind: 'request' },
        { edge: 'send', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // sqs-sending-messages-from-vpc (still no access to other AWS services and endpoints on the internet), sqs-internetwork-traffic-privacy (allows connectivity only to Amazon SQS), concepts (consumer specifies the endpoint service), nat-gateway-pricing (consider endpoints when most NAT traffic goes to AWS services)
      id: 'one-service',
      title: 'One endpoint, one service',
      badge: 'problem',
      text:
        'The app can reach SQS now, but nothing else. It still has **no access** to other AWS services or to the internet. ' +
        'This endpoint allows connectivity **only to SQS**, the service you picked when you created it. To reach another AWS service privately, you create an endpoint for that service too. ' +
        'If most of a NAT gateway’s traffic goes to AWS services, AWS suggests endpoints for those services to cut the cost.',
      metrics: [
        { id: 'sent', label: 'Messages sent', value: 'Yes', tone: 'good' },
        { id: 'internet', label: 'Internet access', value: 'Still none', tone: 'neutral' },
      ],
      nodes: { app: 'highlight' },
      flows: [
        { edge: 'send', kind: 'request' },
        { edge: 'send', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Interface endpoints, recapped',
      badge: 'recap',
      text:
        'An **interface endpoint** puts a **network interface** with a private address in your subnet, one per Availability Zone, and connects it to one AWS service through PrivateLink. ' +
        '**Private DNS** makes the usual service name point at it, so your code doesn’t change. Its **security group** must allow your traffic in, usually HTTPS. ' +
        'No internet gateway, no NAT gateway. A **gateway endpoint** is the free, route-based option, but only for S3 and DynamoDB.',
      callout: { type: 'try-it', text: 'Go back to step 5 and watch the message stop at the security group. Then step 6, where one inbound rule fixes it.' },
      flows: [
        { edge: 'lookup', kind: 'request' },
        { edge: 'lookup', kind: 'response', delayMs: 1100 },
        { edge: 'send', kind: 'request', delayMs: 1900 },
        { edge: 'send', kind: 'response', delayMs: 3600 },
      ],
    },
  ],

  // All read and checked on 2026-12-21.
  sources: [
    { title: 'What is AWS PrivateLink?', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/what-is-privatelink.html' },
    { title: 'AWS PrivateLink concepts', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/concepts.html' },
    { title: 'Access AWS services through AWS PrivateLink', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/privatelink-access-aws-services.html' },
    { title: 'Access an AWS service using an interface VPC endpoint', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/create-interface-endpoint.html' },
    { title: 'AWS services that integrate with AWS PrivateLink', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/aws-services-privatelink-support.html' },
    { title: 'Gateway endpoints', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html' },
    { title: 'Gateway endpoints for Amazon S3', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html' },
    { title: 'Default security groups for your VPCs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/default-security-group.html' },
    { title: 'Pricing for NAT gateways', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html' },
    { title: 'Internetwork traffic privacy in Amazon SQS', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-internetwork-traffic-privacy.html' },
    { title: 'Tutorial: Sending a message to an Amazon SQS queue from Amazon Virtual Private Cloud', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-sending-messages-from-vpc.html' },
  ],
};

export default lesson;
