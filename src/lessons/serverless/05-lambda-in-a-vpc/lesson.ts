/**
 * Serverless lesson 5: Lambda inside your VPC (reaching a private RDS database, attaching a function to
 * private subnets with a security group, Hyperplane ENIs, chaining security groups to the database,
 * losing internet access, getting it back with a NAT gateway or a gateway endpoint, subnets in several
 * Availability Zones, RDS Proxy).
 *
 * Verified against the AWS Lambda Developer Guide, the Amazon RDS User Guide, the Amazon VPC User Guide
 * and the AWS PrivateLink Guide on 2026-12-14.
 * Each AWS statement below matches the page noted next to it in `sources`. Re-verify if you change any
 * claim. Voice: plain and human, no em or en dashes.
 *
 * Deliberately NOT claimed (the docs pages read for this lesson don't say it): a database port number
 * (the text says “the database’s port”), how long a blocked connection takes to fail, and any rule about
 * which subnets a NAT gateway serves.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The function is drawn twice: outside the VPC (steps 1 and 2) and on the private subnet (from step 3).
 *   In AWS the function always runs in a VPC that Lambda owns; attaching it to your VPC gives it a
 *   network interface (a Hyperplane ENI) in your subnet. Step 3 says so. The ENI is not drawn.
 * - “No route” is drawn as the dot fading at the function: the request never gets out of the VPC.
 *   As in the networking lessons, the scene still draws each edge as a faint line once both of its
 *   ends are visible (for example the function to the payment service in steps 3 to 6, and the
 *   function outside the VPC to the database in steps 1 and 2). The text says those paths don’t work.
 * - In step 7, traffic to DynamoDB also goes out through the NAT gateway. Only the payment call is
 *   drawn on that path; the text says the table traffic takes it too.
 * - Only one Availability Zone is drawn. Step 9 says to use subnets in several zones.
 * - The NAT gateway is the standard (zonal) kind in a public subnet, as on the Lambda internet-access
 *   page. Step 7’s callout says regional NAT gateways also exist (no public subnet, several zones).
 * - Only the database’s security group is drawn as a block. The function’s own security group is in
 *   the text only.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): inside the VPC, the private subnet (back row, gy 2.2) runs from
 * the database through its security group to the function; the public subnet (front row, gy 6.4) holds
 * the NAT gateway in front of the function, with the internet gateway on the VPC edge. Outside on the
 * right, from back to front: the DynamoDB table, the function before it joins the VPC, and the payment
 * service on the internet. The gateway endpoint sits on the VPC’s right edge, in line with the table path.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'serverless',
  slug: 'lambda-in-a-vpc',
  order: 5,
  title: 'Lambda inside your VPC',
  summary: 'Let a Lambda function reach a private database by attaching it to your VPC. Then see why it loses the internet, and two ways to get it back.',
  minutes: 10,
  level: 'intermediate',
  outcomes: [
    'Why a function can’t reach a private database until you attach it to your VPC',
    'What attaching does: private subnets, a security group and a network interface',
    'How to link the function’s security group to the database’s',
    'Why the function loses internet access, and how a NAT gateway or a gateway endpoint brings it back',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'Your VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [13, 9] },
      { id: 'private', kind: 'subnet', label: 'Private subnet', sublabel: '10.0.1.0/24', pos: [1.2, 0.8], size: [8.4, 2.8], parent: 'vpc' },
      { id: 'public', kind: 'subnet', label: 'Public subnet', sublabel: '10.0.2.0/24', pos: [1.2, 5], size: [8.4, 2.8], parent: 'vpc' },
      { id: 'rds', kind: 'rds', label: 'shop-db', sublabel: 'RDS database', pos: [3.2, 2.2], parent: 'private' },
      { id: 'dbsg', kind: 'sg', label: 'DB security group', sublabel: 'inbound rules', pos: [5.8, 2.2], parent: 'private' },
      { id: 'fn', kind: 'lambda', label: 'orders', sublabel: 'attached to your VPC', pos: [8.4, 2.2], parent: 'private' },
      { id: 'natgw', kind: 'natgw', label: 'NAT gateway', pos: [8.4, 6.4], parent: 'public' },
      { id: 'igw', kind: 'igw', label: 'Internet gateway', pos: [11.6, 6.4], parent: 'vpc' },
      { id: 'vpce', kind: 'endpoint', label: 'Gateway endpoint', sublabel: 'DynamoDB', pos: [11.6, 2.2], parent: 'vpc' },
      { id: 'ddb', kind: 'dynamodb', label: 'receipts', sublabel: 'DynamoDB table', pos: [15, -1.2] },
      { id: 'fnOut', kind: 'lambda', label: 'orders', sublabel: 'Lambda function', pos: [15, 2.2] },
      { id: 'internet', kind: 'internet', label: 'Payment service', sublabel: 'on the internet', pos: [15, 6.4] },
    ],
    edges: [
      // Before the function joins the VPC.
      { id: 'out-ddb', from: 'fnOut', to: 'ddb' },
      { id: 'out-api', from: 'fnOut', to: 'internet' },
      { id: 'out-db', from: 'fnOut', to: 'rds' },
      // After: to the database through its security group.
      { id: 'db', from: 'fn', to: 'rds', via: ['dbsg'] },
      // To the payment service (skips the NAT gateway and internet gateway until they are shown).
      { id: 'api', from: 'fn', to: 'internet', via: ['natgw', 'igw'] },
      // To the DynamoDB table (skips the endpoint until it is shown).
      { id: 'ddb', from: 'fn', to: 'ddb', via: ['vpce'] },
    ],
  },

  steps: [
    {
      // configuration-vpc (runs in a Lambda-owned VPC, not visible; internet access by default), configuration-vpc-internet
      id: 'the-goal',
      title: 'A function that needs a database',
      badge: 'setup',
      text:
        'Your `orders` Lambda function saves receipts to a DynamoDB table and calls a payment service on the internet. ' +
        'By default, every Lambda function runs inside a VPC that Lambda owns and manages. You can’t see it, and it has **access to the public internet**. So both calls just work. ' +
        'Now the function also has to read orders from your **database**. That part fails.',
      metrics: [
        { id: 'db', label: 'Function → database', value: 'No', tone: 'bad' },
        { id: 'out', label: 'Payments and receipts', value: 'Working', tone: 'good' },
      ],
      nodes: { fnOut: 'highlight' },
      flows: [
        { edge: 'out-api', kind: 'request' },
        { edge: 'out-api', kind: 'response', delayMs: 1500 },
        { edge: 'out-ddb', kind: 'request', delayMs: 400 },
        { edge: 'out-db', kind: 'dropped', stopAt: 'fnOut', delayMs: 800 },
      ],
    },
    {
      // services-rds (function must be in the same VPC as the database), configuration-vpc-internet (public subnet definition)
      id: 'private-db',
      title: 'The database lives in your VPC',
      badge: 'problem',
      text:
        'The database, `shop-db`, is an **Amazon RDS** instance in a **private subnet** of your own VPC. That subnet has no direct route to an internet gateway, which keeps the database away from the internet. Good. ' +
        'But your function runs in Lambda’s VPC, not yours, so it has no way in. ' +
        'AWS says it plainly: to connect to a database, your function must be in the **same VPC** where the database runs.',
      nodes: { private: 'highlight', rds: 'highlight' },
      flows: [{ edge: 'out-db', kind: 'dropped', stopAt: 'fnOut' }],
    },
    {
      // configuration-vpc (attach through private subnets; subnets and security groups; Hyperplane ENI; Pending, several minutes; AWSLambdaVPCAccessExecutionRole), troubleshooting-networking (all outbound requests go through the VPC)
      id: 'attach',
      title: 'Attach the function to your VPC',
      badge: 'build',
      text:
        'So you **attach the function to your VPC**. You pick **private subnets** and a **security group** for it. ' +
        'Lambda then creates a network interface in your subnet, called a **Hyperplane ENI**. That can take several minutes, and a brand-new function stays **Pending** until it’s ready. ' +
        'From now on, **all** of the function’s outbound requests go through your VPC. ' +
        'Its execution role needs permission to create network interfaces. The AWS managed policy `AWSLambdaVPCAccessExecutionRole` covers it.',
      callout: {
        type: 'key-idea',
        text: 'The function still runs in Lambda’s own VPC. The network interface is its doorway into yours.',
      },
      metrics: [
        { id: 'db', label: 'Function → database', value: 'Not yet', tone: 'warn' },
        { id: 'out', label: 'Payments and receipts', value: 'Not checked', tone: 'warn' },
      ],
      show: ['fn'],
      nodes: { fnOut: 'hidden', fn: 'highlight', private: 'highlight' },
    },
    {
      // security-group-rules (allow rules only; no inbound rules means no inbound traffic)
      id: 'sg-blocks',
      title: 'Break it: the database says no',
      badge: 'break',
      text:
        'The function sends its first query, and the connection fails. It gets as far as the database’s **security group** and stops. ' +
        'A security group only has **allow** rules, and it lets in only what its inbound rules allow. ' +
        'None of the database’s rules mention your function. Being in the same VPC isn’t enough on its own.',
      metrics: [
        { id: 'db', label: 'Function → database', value: 'Blocked', tone: 'bad' },
        { id: 'out', label: 'Payments and receipts', value: 'Not checked', tone: 'warn' },
      ],
      show: ['dbsg'],
      nodes: { fnOut: 'hidden', dbsg: 'blocked' },
      flows: [{ edge: 'db', kind: 'blocked', stopAt: 'dbsg' }],
    },
    {
      // lambda-rds-connect (DB security group inbound from the function's group; function's group outbound to the DB's group), security-group-rules (a group as source or destination)
      id: 'chain-groups',
      title: 'Fix it: link the security groups',
      badge: 'fix',
      text:
        'You link the two security groups. The database’s group gets an **inbound** rule whose source is the **function’s security group**, on the database’s port. ' +
        'The function’s group gets an **outbound** rule whose destination is the database’s group. ' +
        'A rule that names a security group covers everything that uses that group. So the function can now connect, and queries come back.',
      callout: {
        type: 'try-it',
        text: 'The RDS console can connect a Lambda function to a database for you. It creates a security group for each side, with rules like these.',
      },
      metrics: [
        { id: 'db', label: 'Function → database', value: 'Yes', tone: 'good' },
        { id: 'out', label: 'Payments and receipts', value: 'Not checked', tone: 'warn' },
      ],
      nodes: { fnOut: 'hidden', dbsg: 'highlight' },
      flows: [
        { edge: 'db', kind: 'request' },
        { edge: 'db', kind: 'response', delayMs: 1400 },
      ],
    },
    {
      // configuration-vpc (only resources within the VPC; public subnet gives no internet access or public IP), troubleshooting-networking (loses internet access; timeouts)
      id: 'lost-internet',
      title: 'Break it: cut off from the internet',
      badge: 'break',
      text:
        'Orders load again. But now payments fail and receipts stop saving: both calls **time out**. ' +
        'Once attached, the function can only reach what’s available inside your VPC, unless the VPC itself has internet access. ' +
        'Your private subnet has no route out. So the call to the payment service and the call to DynamoDB never leave.',
      callout: {
        type: 'watch-out',
        text: 'Moving the function to a **public subnet** won’t help. Connecting a function to a public subnet doesn’t give it internet access or a public IP address.',
      },
      metrics: [
        { id: 'db', label: 'Function → database', value: 'Yes', tone: 'good' },
        { id: 'out', label: 'Payments and receipts', value: 'Timing out', tone: 'bad' },
      ],
      nodes: { fnOut: 'hidden', fn: 'highlight' },
      flows: [
        { edge: 'api', kind: 'dropped', stopAt: 'fn' },
        { edge: 'ddb', kind: 'dropped', stopAt: 'fn', delayMs: 600 },
      ],
    },
    {
      // configuration-vpc-internet (NAT gateway in a public subnet; 0.0.0.0/0 to NAT in the private route table; public subnet routes to an internet gateway), nat-gateway-pricing (endpoint advice), security-group-rules (no outbound rules, no outbound traffic), lambda-rds-connect (lambda-rds-n has only one outbound rule), nat-gateways-regional
      id: 'nat-gateway',
      title: 'Fix it: a NAT gateway',
      badge: 'fix',
      text:
        'You add a **NAT gateway** in a **public subnet**, one whose route table sends `0.0.0.0/0` to an internet gateway. ' +
        'Then, in the **private** subnet’s route table, you add `0.0.0.0/0 → NAT gateway`. ' +
        'The function’s calls now leave through the NAT gateway and the internet gateway. Payments work again, and the receipts reach DynamoDB the same way. ' +
        'The function’s security group must allow this traffic out too. A group the RDS console made only allows traffic to the database.',
      callout: {
        type: 'key-idea',
        text: 'This is a standard (zonal) NAT gateway. AWS also offers **regional** NAT gateways, which spread across Availability Zones and need no public subnet.',
      },
      metrics: [
        { id: 'db', label: 'Function → database', value: 'Yes', tone: 'good' },
        { id: 'out', label: 'Payments and receipts', value: 'Working, via NAT', tone: 'good' },
      ],
      show: ['public', 'natgw', 'igw'],
      nodes: { fnOut: 'hidden', natgw: 'highlight' },
      flows: [
        { edge: 'api', kind: 'request' },
        { edge: 'api', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // nat-gateway-pricing (hours and gigabytes), gateway-endpoints (S3 and DynamoDB; no internet gateway or NAT device; no additional charge; prefix list route; selected route tables; longest prefix match; security groups must allow traffic to the service), vpc-endpoints-ddb (same Region), troubleshooting-networking (use VPC endpoints), nat-gateway-pricing (consider endpoints)
      id: 'gateway-endpoint',
      title: 'A private path to DynamoDB',
      badge: 'fix',
      text:
        'A NAT gateway charges for every hour it’s available and every gigabyte it processes, receipts included. For AWS services there’s a better path. ' +
        'A **gateway endpoint** connects your VPC to DynamoDB (or S3) without an internet gateway or NAT device, at **no additional charge**. ' +
        'It adds a route to the private subnet’s route table. Its destination is a **prefix list**, AWS’s list of DynamoDB’s addresses in this Region. ' +
        'The most specific matching route wins, so receipts now take the endpoint.',
      callout: {
        type: 'key-idea',
        text: 'Use a **NAT gateway** for the internet, and **VPC endpoints** for AWS services. A gateway endpoint only works in its own Region, and the function’s security group must allow traffic out to the prefix list.',
      },
      metrics: [
        { id: 'db', label: 'Function → database', value: 'Yes', tone: 'good' },
        { id: 'out', label: 'Payments and receipts', value: 'Working', tone: 'good' },
      ],
      show: ['vpce'],
      nodes: { fnOut: 'hidden', vpce: 'highlight', ddb: 'highlight' },
      flows: [
        { edge: 'ddb', kind: 'request' },
        { edge: 'ddb', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // security-resilience (Lambda runs in several AZs; specify subnets in multiple AZs), configuration-vpc (ENI per subnet and security group combination, shared), troubleshooting-networking, services-rds (RDS Proxy)
      id: 'two-zones',
      title: 'More than one zone',
      badge: 'build',
      text:
        'Lambda runs your function in several **Availability Zones**, so trouble in one zone doesn’t stop it. Once it’s attached to your VPC, that also depends on the subnets you pick. ' +
        'AWS says to **specify subnets in multiple Availability Zones** for high availability. ' +
        'Lambda creates a network interface for each subnet and security group pair, and other functions using the same pair can share it.',
      callout: {
        type: 'watch-out',
        text: 'Many copies of a function can open many database connections. AWS recommends **RDS Proxy** for production: it keeps a pool of shared connections, so the function can scale without exhausting them.',
      },
      nodes: { fnOut: 'hidden', fn: 'highlight', private: 'highlight' },
      flows: [
        { edge: 'db', kind: 'request' },
        { edge: 'db', kind: 'response', delayMs: 1400 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Lambda in a VPC, recapped',
      badge: 'recap',
      text:
        'To reach a private database, **attach** the function to your VPC: private subnets in several zones, plus a security group. Lambda adds a **network interface** there. ' +
        'Let the database’s security group allow the **function’s security group** in. ' +
        'Attached, the function has **no internet** of its own. Add a **NAT gateway** for the internet, and a **gateway endpoint** for S3 or DynamoDB.',
      callout: { type: 'try-it', text: 'Go back to step 6, then step 7. Same function, same calls: only the network around it changed.' },
      nodes: { fnOut: 'hidden' },
      flows: [
        { edge: 'db', kind: 'request' },
        { edge: 'db', kind: 'response', delayMs: 1400 },
        { edge: 'api', kind: 'request', delayMs: 400 },
        { edge: 'api', kind: 'response', delayMs: 2200 },
        { edge: 'ddb', kind: 'request', delayMs: 800 },
        { edge: 'ddb', kind: 'response', delayMs: 2300 },
      ],
    },
  ],

  // All read and checked on 2026-12-14.
  sources: [
    { title: 'Giving Lambda Event Functions access to resources in an Amazon VPC', url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc.html' },
    { title: 'Enable internet access for VPC-connected Lambda Event Functions', url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc-internet.html' },
    { title: 'Troubleshoot networking issues in Lambda', url: 'https://docs.aws.amazon.com/lambda/latest/dg/troubleshooting-networking.html' },
    { title: 'Resilience in AWS Lambda', url: 'https://docs.aws.amazon.com/lambda/latest/dg/security-resilience.html' },
    { title: 'Using AWS Lambda with Amazon RDS', url: 'https://docs.aws.amazon.com/lambda/latest/dg/services-rds.html' },
    { title: 'Automatically connecting a Lambda function and a DB instance', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/lambda-rds-connect.html' },
    { title: 'Security group rules', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html' },
    { title: 'Regional NAT gateways for automatic multi-AZ expansion', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html' },
    { title: 'Pricing for NAT gateways', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html' },
    { title: 'Gateway endpoints', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html' },
    { title: 'Gateway endpoints for Amazon DynamoDB', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-ddb.html' },
  ],
};

export default lesson;
