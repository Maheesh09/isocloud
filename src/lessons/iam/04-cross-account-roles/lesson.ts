/**
 * IAM lesson 4: Working across AWS accounts (why teams use several accounts, a role in another
 * account, a trust policy naming the other account, AssumeRole and temporary credentials, both
 * sides must allow).
 *
 * Verified against the IAM User Guide, the AWS STS API Reference and the "Organizing Your AWS
 * Environment Using Multiple Accounts" whitepaper on 2026-12-13. Each AWS statement below matches
 * the page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - AWS accounts have no plate kind, so which account a node belongs to is given in its sublabel
 *   ("dev account", "prod account") and in the step text.
 * - Calling AssumeRole is drawn as a dot from Maya through her policy to the role. In AWS the call
 *   goes to AWS STS, which checks the role's trust policy (the text says so).
 * - Maya's own policy is drawn as a checkpoint on her path (like IAM lesson 2). A dot stopping at it
 *   means "this policy is why the request was denied".
 * - Once Maya has the role's temporary credentials, her requests to the bucket are drawn starting
 *   at the role block.
 * - In step 9 the first dot to the bucket stands for a request made with expired credentials; it
 *   stops at the bucket because AWS no longer recognises them.
 * - Account IDs are the example IDs AWS uses in its own docs (111122223333, 444455556666).
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 3) from Maya through her policy and the
 * role to the prod bucket; the role's trust and permissions policies sit in front of the row.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'iam',
  slug: 'cross-account-roles',
  order: 4,
  title: 'Working across AWS accounts',
  summary: 'Most companies use more than one AWS account. See how a developer in one account uses a role in another, and why both accounts have to say yes.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Why companies split their work across several AWS accounts',
    'How a role in one account can be used from another',
    'What a trust policy that names another account really allows',
    'Why both accounts have to allow the request',
    'What AssumeRole hands back, and how long it lasts',
  ],

  scene: {
    nodes: [
      { id: 'maya', kind: 'iam-user', label: 'Maya', sublabel: 'dev account', pos: [0, 3] },
      { id: 'devpol', kind: 'iam-policy', label: 'Maya’s policy', sublabel: 'dev account', pos: [4, 3] },
      { id: 'role', kind: 'iam-role', label: 'DeployRole', sublabel: 'prod account', pos: [8.5, 3] },
      { id: 's3', kind: 's3', label: 'prod-app', sublabel: 'S3 bucket, prod account', pos: [13, 3] },
      { id: 'trust', kind: 'iam-policy', label: 'Trust policy', sublabel: 'trusts dev account', pos: [8.5, 7.2] },
      { id: 'perm', kind: 'iam-policy', label: 'Permissions policy', sublabel: 'update prod-app', pos: [13, 7.2] },
    ],
    edges: [
      { id: 'direct', from: 'maya', to: 's3', via: ['devpol'] },
      { id: 'assume', from: 'maya', to: 'role', via: ['devpol'] },
      { id: 'use', from: 'role', to: 's3' },
      { id: 'trust', from: 'trust', to: 'role' },
      { id: 'perm', from: 'perm', to: 'role' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Two accounts, one developer',
      badge: 'setup',
      text:
        'Your company has two AWS accounts: a **dev account** (`444455556666`) where the team builds and tests, and a **prod account** (`111122223333`) where the live app runs. ' +
        'Maya is a developer with an IAM user in the dev account. Today she needs to update files in `prod-app`, an S3 bucket in the prod account. ' +
        'How does someone in one account work in another?',
      metrics: [
        { id: 'works', label: 'Maya can update prod', value: 'No', tone: 'bad' },
        { id: 'yes', label: 'Who says yes', value: 'Nobody yet' },
      ],
      nodes: { maya: 'highlight' },
    },
    {
      // benefits-of-using-multiple-aws-accounts (production vs non-production; limit scope of impact; manage costs)
      id: 'why-accounts',
      title: 'Why use more than one account?',
      badge: 'setup',
      text:
        'AWS suggests keeping production and non-production in **separate accounts**. Then, by default, each environment’s resources and data are kept apart from the others. ' +
        'An account also limits the damage: if a misconfiguration or malicious activity happens in one account, its impact can be contained there. ' +
        'And AWS allocates costs by account, so each account’s spending is easy to report and budget.',
      callout: { type: 'key-idea', text: 'An AWS account is a wall around everything in it. That’s the whole point of having several.' },
      nodes: { maya: 'highlight', s3: 'highlight' },
    },
    {
      // reference_policies_evaluation-logic-cross-account (both evaluations must allow), access_policies-cross-account-resource-access (resource policy or role as a proxy)
      id: 'denied',
      title: 'Her dev access stops at the wall',
      badge: 'problem',
      text:
        'Maya tries the prod bucket with her dev credentials. **Access Denied.** ' +
        'Across two accounts, a request is allowed only if **both** accounts allow it: Maya’s account through her identity-based policy, and the prod account through a policy on its side. ' +
        'Even if her dev policy allows it, nothing in prod mentions Maya, so the answer is no.',
      callout: {
        type: 'key-idea',
        text: 'There are two ways in: a resource-based policy (like a bucket policy) that names Maya’s account, or a **role** in the prod account. This lesson uses a role.',
      },
      metrics: [
        { id: 'works', label: 'Maya can update prod', value: 'No', tone: 'bad' },
        { id: 'yes', label: 'Who says yes', value: 'Not prod', tone: 'bad' },
      ],
      show: ['devpol'],
      nodes: { s3: 'blocked', devpol: 'highlight' },
      flows: [{ edge: 'direct', kind: 'blocked', stopAt: 's3' }],
    },
    {
      // reference_policies_evaluation-logic-cross-account (temporary credentials; access defined in the role's permissions policy), id_roles_common-scenarios_aws-accounts (permissions policy for the bucket)
      id: 'role',
      title: 'A role in the prod account',
      badge: 'build',
      text:
        'The prod admin creates a **role** called `DeployRole` in the prod account. ' +
        'Its **permissions policy** says what the role can do: read and write the `prod-app` bucket, nothing more. ' +
        'Whoever is allowed to assume the role gets **temporary credentials**, and can use them on the prod resources this policy allows.',
      show: ['role', 'perm'],
      nodes: { role: 'highlight', perm: 'highlight' },
      flows: [{ edge: 'perm', kind: 'event' }],
    },
    {
      // reference_policies_elements_principal (12-digit ID of the trusted account; :root delegates to the account; admin must grant access to an identity)
      id: 'trust',
      title: 'The trust policy names the dev account',
      badge: 'build',
      text:
        'The role also needs a **trust policy**: who may assume it. For cross-account access, its **Principal** element (the part that says who) names the trusted account’s 12-digit ID, here `arn:aws:iam::444455556666:root`. ' +
        'This hands the decision to the dev account. An admin there must still give access to the people who should use the role.',
      callout: { type: 'watch-out', text: '`:root` in a trust policy means **the whole account**, not only its root user. Who actually gets in is up to that account’s admins.' },
      metrics: [
        { id: 'works', label: 'Maya can update prod', value: 'Not yet', tone: 'warn' },
        { id: 'yes', label: 'Who says yes', value: 'Prod only', tone: 'warn' },
      ],
      show: ['trust'],
      nodes: { trust: 'highlight' },
      flows: [{ edge: 'trust', kind: 'event' }],
    },
    {
      // API_AssumeRole (user also needs a policy from their own admin allowing AssumeRole on the role ARN)
      id: 'break-it',
      title: 'Break it: only prod said yes',
      badge: 'break',
      text:
        'Maya asks to **assume** `DeployRole`, with an API call named `AssumeRole`. **Denied.** The prod side is ready, but the dev side never agreed. ' +
        'To assume a role in another account, a user also needs a policy from their own admin that allows `AssumeRole` on that role’s **ARN** (Amazon Resource Name, its full unique name). ' +
        'Maya’s policy has nothing like that.',
      metrics: [
        { id: 'works', label: 'Maya can update prod', value: 'No', tone: 'bad' },
        { id: 'yes', label: 'Who says yes', value: 'Prod only', tone: 'bad' },
      ],
      nodes: { devpol: 'blocked', maya: 'highlight' },
      flows: [{ edge: 'assume', kind: 'blocked', stopAt: 'devpol' }],
    },
    {
      // tutorial_cross-account-with-roles (sts:AssumeRole on the role ARN), id_roles_common-scenarios_aws-accounts (STS checks the trust policy, returns temporary credentials), API_AssumeRole (access key ID, secret access key, security token)
      id: 'fix-it',
      title: 'Fix it: dev says yes too',
      badge: 'fix',
      text:
        'The dev admin adds a statement to Maya’s policy: Effect `Allow`, Action `sts:AssumeRole`, Resource `arn:aws:iam::111122223333:role/DeployRole`. ' +
        'Now both sides allow it. **AWS Security Token Service** (AWS STS) checks the role’s trust policy, sees the request comes from the trusted dev account, and returns temporary security credentials: an access key ID, a secret access key and a security token.',
      callout: { type: 'key-idea', text: 'Two yeses: the trust policy in prod, and an `AssumeRole` allow in dev. Either one alone isn’t enough.' },
      metrics: [
        { id: 'works', label: 'Maya can update prod', value: 'Yes', tone: 'good' },
        { id: 'yes', label: 'Who says yes', value: 'Both accounts', tone: 'good' },
      ],
      nodes: { devpol: 'highlight', trust: 'highlight', role: 'highlight' },
      flows: [
        { edge: 'assume', kind: 'request' },
        { edge: 'assume', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // id_roles_common-scenarios_aws-accounts (original permissions suspended, restored on exit), tutorial_cross-account-with-roles (Switch Role; one set of permissions at a time)
      id: 'use-role',
      title: 'Working as DeployRole',
      badge: 'build',
      text:
        'Maya uses the temporary credentials to update `prod-app`. In the console, **Switch Role** does the same thing. ' +
        'While she uses the role, she can do **only** what the role allows. Her usual dev permissions are **suspended**, because only one set of permissions is in effect at a time. ' +
        'When she leaves the role, they come back.',
      nodes: { role: 'highlight', s3: 'highlight' },
      flows: [
        { edge: 'use', kind: 'request' },
        { edge: 'use', kind: 'response', delayMs: 1500 },
      ],
    },
    {
      // API_AssumeRole (DurationSeconds: default 3600, from 900 up to the role's maximum session duration of 1 to 12 hours), id_credentials_temp (not recognised after expiry; request new ones while still permitted)
      id: 'expiry',
      title: 'Credentials that run out',
      badge: 'build',
      text:
        'Credentials from `AssumeRole` last **one hour** by default. Maya can ask for as little as 15 minutes, or for longer, up to the role’s **maximum session duration**, which can be set from 1 to 12 hours. ' +
        'After they expire, AWS no longer recognises them. Maya can then ask for new ones, as long as she still has permission to.',
      callout: {
        type: 'key-idea',
        text: 'Either side can say no. Without the `AssumeRole` allow in dev, or without the dev account in the trust policy, Maya can’t get new credentials.',
      },
      nodes: { role: 'highlight' },
      flows: [
        { edge: 'use', kind: 'blocked', stopAt: 's3' },
        { edge: 'assume', kind: 'request', delayMs: 1400 },
        { edge: 'assume', kind: 'response', delayMs: 3200 },
        { edge: 'use', kind: 'request', delayMs: 4000 },
        { edge: 'use', kind: 'response', delayMs: 5200 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Across accounts, recapped',
      badge: 'recap',
      text:
        'Teams use **separate accounts** to keep environments apart and contain problems. To work across them, the account that owns the resources creates a **role**. ' +
        'Its **permissions policy** says what it can do, and its **trust policy** names the other account. That account’s admin must also allow `sts:AssumeRole` on the role. ' +
        'With **both** yeses, AWS STS hands out **temporary credentials** that expire.',
      callout: { type: 'try-it', text: 'Go back to step 6, then step 7. Same role, same trust policy. The only change is one statement in the dev account.' },
      flows: [
        { edge: 'assume', kind: 'request' },
        { edge: 'assume', kind: 'response', delayMs: 1900 },
        { edge: 'use', kind: 'request', delayMs: 2600 },
        { edge: 'use', kind: 'response', delayMs: 3800 },
      ],
    },
  ],

  // All read and checked on 2026-12-13.
  sources: [
    { title: 'Benefits of using multiple AWS accounts', url: 'https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/benefits-of-using-multiple-aws-accounts.html' },
    { title: 'Cross account resource access in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies-cross-account-resource-access.html' },
    { title: 'Cross-account policy evaluation logic', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html' },
    { title: 'Access for an IAM user in another AWS account that you own', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_aws-accounts.html' },
    { title: 'IAM tutorial: Delegate access across AWS accounts using IAM roles', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/tutorial_cross-account-with-roles.html' },
    { title: 'AWS JSON policy elements: Principal', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_principal.html' },
    { title: 'AssumeRole', url: 'https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html' },
    { title: 'Temporary security credentials in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp.html' },
  ],
};

export default lesson;
