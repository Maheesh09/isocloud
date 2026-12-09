/**
 * Storage lesson 4: Who can read your bucket? (private by default, identity-based policies vs bucket
 * policies, cross-account access, Block Public Access and its four settings, a bucket made public by
 * mistake, RestrictPublicBuckets and BlockPublicPolicy, ACLs turned off, IAM Access Analyzer for S3).
 *
 * Verified against the Amazon S3 User Guide on 2026-12-09. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Deliberately NOT claimed (the docs pages read don't say it): exactly what the console's
 * "Block all public access" checkbox switches on. Step 7 says "all four settings", which the Block
 * Public Access page recommends, and names RestrictPublicBuckets as the one that blocks the stranger.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Requests are drawn passing Block Public Access and the bucket policy like checkpoints. In S3, all
 *   the policies and settings are evaluated together for one decision; a dot stopping at a block means
 *   "this is why".
 * - Block Public Access is a setting on the bucket (and account), not a policy. There is no node kind
 *   for it, so it is drawn as a policy block in front of the bucket.
 * - The partner is drawn as one IAM user. The text says their own account must also allow the request.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 2) from the stranger through Block Public
 * Access and the bucket policy to the bucket. Ana and her identity-based policy sit on a row in front
 * (gy 6); the partner in another account sits behind (gy −1.8) and joins the row at Block Public Access.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'storage',
  slug: 's3-access-control',
  order: 4,
  title: 'Who can read your bucket?',
  summary: 'S3 buckets start private. See how identity-based and bucket policies grant access, how Block Public Access guards you, and how to fix a bucket made public by mistake.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Why every S3 bucket starts out private',
    'When to use an identity-based policy and when to use a bucket policy',
    'How Block Public Access overrides policies that would make data public',
    'How to spot and properly fix a bucket made public by mistake',
  ],

  scene: {
    nodes: [
      { id: 'stranger', kind: 'user', label: 'Stranger', sublabel: 'anyone on the internet', pos: [0, 2] },
      { id: 'bpa', kind: 'iam-policy', label: 'Block Public Access', sublabel: 'bucket setting', pos: [4, 2] },
      { id: 'bp', kind: 'iam-policy', label: 'Bucket policy', sublabel: 'resource-based', pos: [7.6, 2] },
      { id: 's3', kind: 's3', label: 'team-files', sublabel: 'S3 bucket', pos: [11.2, 2] },
      { id: 'ana', kind: 'iam-user', label: 'Ana', sublabel: 'your account', pos: [0, 6] },
      { id: 'idp', kind: 'iam-policy', label: 'Ana’s policy', sublabel: 'identity-based', pos: [4, 6] },
      { id: 'partner', kind: 'iam-user', label: 'Partner', sublabel: 'another AWS account', pos: [0, -1.8] },
    ],
    edges: [
      { id: 'ana', from: 'ana', to: 's3', via: ['idp'] },
      { id: 'pub', from: 'stranger', to: 's3', via: ['bpa', 'bp'] },
      { id: 'partner', from: 'partner', to: 's3', via: ['bpa', 'bp'] },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Files only your team should see',
      badge: 'setup',
      text:
        'Your company keeps internal reports in an S3 bucket called `team-files`. **Ana**, on your team, needs to read them. A partner company will need them later too. ' +
        'Everyone else on the internet must **never** see them. ' +
        'In this lesson you’ll give the right people access, watch the bucket become public by mistake, and lock it down again.',
      metrics: [
        { id: 'public', label: 'Strangers can read', value: 'No', tone: 'good' },
        { id: 'ana', label: 'Ana can read', value: 'Not yet' },
      ],
      nodes: { s3: 'highlight' },
    },
    {
      // access-management ("By default, all Amazon S3 resources are private"; root user and IAM identities with the required permission)
      id: 'private',
      title: 'Private by default',
      badge: 'problem',
      text:
        'Ana tries to open a report and gets **Access Denied**. That’s on purpose. **By default, all S3 resources are private.** ' +
        'Only the root user of the account that created the bucket, and IAM identities in that account **that have the required permission**, can reach it. ' +
        'Ana is in the right account, but nothing gives her permission yet. A stranger’s request is denied too.',
      callout: { type: 'key-idea', text: 'Nobody gets in, not even your own team, until a policy allows it.' },
      metrics: [
        { id: 'public', label: 'Strangers can read', value: 'No', tone: 'good' },
        { id: 'ana', label: 'Ana can read', value: 'No', tone: 'bad' },
      ],
      nodes: { ana: 'highlight' },
      flows: [
        { edge: 'ana', kind: 'blocked', stopAt: 's3' },
        { edge: 'pub', kind: 'blocked', stopAt: 's3', delayMs: 900 },
      ],
    },
    {
      // access-management (identity-based policy: JSON, attached to IAM users, groups or roles), access-control-auth-workflow-object-operation (parent account owns the resource: user policy or resource policy)
      id: 'identity-policy',
      title: 'A policy on Ana',
      badge: 'build',
      text:
        'You attach an **identity-based policy** to Ana. It’s a JSON policy attached to an IAM user, group or role. Hers allows `s3:GetObject` on `arn:aws:s3:::team-files/*`. ' +
        'Because Ana’s own account owns the bucket, it can grant her access **either** with a policy on Ana **or** with a policy on the bucket. ' +
        'A policy on Ana is enough, and her request now succeeds.',
      metrics: [
        { id: 'public', label: 'Strangers can read', value: 'No', tone: 'good' },
        { id: 'ana', label: 'Ana can read', value: 'Yes', tone: 'good' },
      ],
      show: ['idp'],
      nodes: { idp: 'highlight' },
      flows: [
        { edge: 'ana', kind: 'request' },
        { edge: 'ana', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // access-management (another AWS account: bucket policy, not an identity-based policy), bucket-policies (resource-based; only the bucket owner can attach it), how-s3-evaluates-access-control (permission from both accounts)
      id: 'bucket-policy',
      title: 'A bucket policy for the partner',
      badge: 'build',
      text:
        'The partner works in **another AWS account**. A policy on someone in your account can’t help them: to grant another account access, you use a **bucket policy** (or one of a few other tools AWS recommends). ' +
        'A bucket policy is a **resource-based** policy attached to the bucket itself, and only the bucket owner can attach one. ' +
        'The partner’s own account must also allow the request, because it needs permission from **both** sides.',
      callout: { type: 'key-idea', text: 'An identity-based policy is attached to **who**. A bucket policy is attached to **what**, and can name identities in other accounts.' },
      metrics: [
        { id: 'public', label: 'Strangers can read', value: 'No', tone: 'good' },
        { id: 'partner', label: 'Partner can read', value: 'Yes', tone: 'good' },
      ],
      show: ['bp', 'partner'],
      nodes: { bp: 'highlight', partner: 'highlight' },
      flows: [
        { edge: 'partner', kind: 'request' },
        { edge: 'partner', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // access-management (Block Public Access enabled by default on new buckets), access-control-block-public-access (levels; overrides policies and permissions; four settings)
      id: 'block-public-access',
      title: 'Block Public Access: the safety net',
      badge: 'build',
      text:
        'On top of policies, S3 has **Block Public Access**. When you create a bucket, it’s turned on by default. ' +
        'You can set it for an organization, an account, a bucket or an access point, and it **overrides** policies and permissions to limit public access. ' +
        'It has four settings: two for **ACLs** (`BlockPublicAcls`, `IgnorePublicAcls`) and two for **policies** (`BlockPublicPolicy`, `RestrictPublicBuckets`).',
      show: ['bpa'],
      nodes: { bpa: 'highlight' },
      flows: [
        { edge: 'ana', kind: 'request' },
        { edge: 'ana', kind: 'response', delayMs: 1600 },
      ],
    },
    {
      // WebsiteAccessPermissionsReqd (clear "Block all public access", then a bucket policy granting everyone s3:GetObject; anyone on the internet), security-best-practices ("Principal": "*" effectively means anyone)
      id: 'break-it',
      title: 'Break it: public by mistake',
      badge: 'break',
      text:
        'A teammate wants to share one brochure on the web. Your account doesn’t have Block Public Access turned on, so the bucket’s setting is the only one. Following the static website guide, they clear **Block all public access** on `team-files`, then add a statement to the bucket policy: allow `s3:GetObject` on `team-files/*` to `"Principal": "*"`. ' +
        '`"Principal": "*"` means **anyone**, and `team-files/*` means **every object**. ' +
        'Now anyone on the internet can read every internal report, not just the brochure.',
      callout: { type: 'watch-out', text: 'AWS’s best practices tell you to look for bucket policies that allow `"Principal": "*"`. It effectively means anyone.' },
      metrics: [
        { id: 'public', label: 'Strangers can read', value: 'Everything', tone: 'bad' },
        { id: 'partner', label: 'Partner can read', value: 'Yes', tone: 'good' },
      ],
      nodes: { bpa: 'dim', bp: 'failed', stranger: 'highlight' },
      flows: [
        { edge: 'pub', kind: 'request', count: 2 },
        { edge: 'pub', kind: 'response', delayMs: 1800, count: 2 },
      ],
    },
    {
      // access-control-block-public-access (turn on all four settings; RestrictPublicBuckets: only AWS service principals and authorized users in the owner's account; blocks cross-account access from a public policy, including delegation to specific accounts)
      id: 'fix-fast',
      title: 'Fix it fast: the safety net back on',
      badge: 'fix',
      text:
        'You turn Block Public Access on again for the bucket, with all four settings on, as AWS recommends. With **RestrictPublicBuckets**, a bucket with a public policy can only be used by AWS service principals and authorized users in the bucket owner’s account. ' +
        'The stranger is blocked, and Ana still gets in. But the partner is blocked too: S3 also blocks **cross-account** access that comes from a public policy, even a statement naming the partner’s account.',
      metrics: [
        { id: 'public', label: 'Strangers can read', value: 'No', tone: 'good' },
        { id: 'partner', label: 'Partner can read', value: 'No', tone: 'bad' },
      ],
      nodes: { bpa: 'highlight', bp: 'failed' },
      flows: [
        { edge: 'pub', kind: 'blocked', stopAt: 'bpa' },
        { edge: 'partner', kind: 'blocked', stopAt: 'bpa', delayMs: 700 },
        { edge: 'ana', kind: 'request', delayMs: 1400 },
        { edge: 'ana', kind: 'response', delayMs: 3000 },
      ],
    },
    {
      // access-control-block-public-access (doesn't alter existing policies; removing the setting makes the bucket public again; BlockPublicPolicy rejects PutBucketPolicy if public; apply at account level), access-management (Block Public Access setting enabled by default)
      id: 'fix-properly',
      title: 'Fix it properly: remove the public part',
      badge: 'fix',
      text:
        'Block Public Access **doesn’t change** existing policies. The public statement is still there, and if anyone turns the setting off again, the bucket is public again. ' +
        'So you delete that statement and keep the one for the partner. The policy is no longer public, so the partner gets back in. ' +
        'And with **BlockPublicPolicy** on, S3 rejects any new bucket policy that allows public access.',
      callout: {
        type: 'watch-out',
        text: 'Turn on **BlockPublicPolicy** for the whole **account** too (AWS recommends all four settings there). Otherwise someone who can change a bucket policy could use it to switch off the bucket’s own settings.',
      },
      metrics: [
        { id: 'public', label: 'Strangers can read', value: 'No', tone: 'good' },
        { id: 'partner', label: 'Partner can read', value: 'Yes', tone: 'good' },
      ],
      nodes: { bp: 'highlight', bpa: 'highlight' },
      flows: [
        { edge: 'pub', kind: 'blocked', stopAt: 'bpa' },
        { edge: 'partner', kind: 'request', delayMs: 700 },
        { edge: 'partner', kind: 'response', delayMs: 2400 },
      ],
    },
    {
      // access-management (Bucket owner enforced is the default; ACLs off; policies exclusively), WebsiteAccessPermissionsReqd (ACL requests fail; keep ACLs disabled), security-best-practices (IAM Access Analyzer for S3)
      id: 'acls-and-checks',
      title: 'ACLs off, and a second pair of eyes',
      badge: 'build',
      text:
        'One more way in is an **ACL**, a list of grants on a bucket or object. By default, ACLs are **turned off**, so the bucket uses policies alone and requests to set an ACL fail. AWS recommends keeping them off unless you need to control access to each object separately. ' +
        'To catch mistakes like today’s, **IAM Access Analyzer for S3** alerts you when a bucket allows access to anyone on the internet or to other AWS accounts, and shows where that access comes from.',
      callout: { type: 'try-it', text: 'In Access Analyzer, the partner shows up as access shared with another account. That one is on purpose; a public finding would not be.' },
      nodes: { s3: 'highlight' },
      flows: [
        { edge: 'ana', kind: 'request' },
        { edge: 'ana', kind: 'response', delayMs: 1600 },
        { edge: 'partner', kind: 'request', delayMs: 700 },
        { edge: 'partner', kind: 'response', delayMs: 2500 },
        { edge: 'pub', kind: 'blocked', stopAt: 'bpa', delayMs: 1400 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'S3 access, recapped',
      badge: 'recap',
      text:
        'S3 buckets are **private by default**. In your own account, an **identity-based policy** or a **bucket policy** can grant access. Other accounts need a bucket policy (or another tool AWS recommends), plus permission from their own side. ' +
        '`"Principal": "*"` means anyone. **Block Public Access** overrides policies that would make data public, but doesn’t remove them, so fix the policy too. ' +
        'Keep ACLs off, and let IAM Access Analyzer double-check.',
      callout: { type: 'try-it', text: 'Go back to step 6, then jump to step 8. Same bucket, same brochure, very different morning.' },
      flows: [
        { edge: 'ana', kind: 'request' },
        { edge: 'ana', kind: 'response', delayMs: 1600 },
        { edge: 'partner', kind: 'request', delayMs: 700 },
        { edge: 'partner', kind: 'response', delayMs: 2500 },
        { edge: 'pub', kind: 'blocked', stopAt: 'bpa', delayMs: 1400 },
      ],
    },
  ],

  // All read and checked on 2026-12-09.
  sources: [
    { title: 'Access control in Amazon S3', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-management.html' },
    { title: 'Bucket policies for Amazon S3', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-policies.html' },
    { title: 'How Amazon S3 authorizes a request', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/how-s3-evaluates-access-control.html' },
    { title: 'How Amazon S3 authorizes a request for an object operation', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-auth-workflow-object-operation.html' },
    { title: 'Blocking public access to your Amazon S3 storage', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html' },
    { title: 'Setting permissions for website access', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteAccessPermissionsReqd.html' },
    { title: 'Security best practices for Amazon S3', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html' },
  ],
};

export default lesson;
