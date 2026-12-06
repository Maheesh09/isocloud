/**
 * IAM lesson 2: How AWS decides allow or deny (implicit deny, policy statements, identity-based vs
 * resource-based policies, explicit deny, permissions boundaries, the bigger picture).
 *
 * Verified against the IAM User Guide on 2026-12-06. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The request is drawn passing each policy like a checkpoint. In AWS, the policies are all
 *   evaluated together for one decision; a dot stopping at a block means "this policy is why".
 * - The bucket policy is drawn as its own block in front of the bucket it is attached to.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 2) from Ana to the bucket, with her
 * identity policy, the permissions boundary (shown in step 7) and the bucket policy in between.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'iam',
  slug: 'policy-evaluation',
  order: 2,
  title: 'How AWS decides: allow or deny',
  summary: 'Every request to AWS gets a yes or a no. Learn the three rules behind that answer, and how to read an Access Denied error.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Why everything is denied until something allows it',
    'What goes into a policy statement',
    'Identity-based vs resource-based policies',
    'Why one deny beats any number of allows',
    'How a permissions boundary caps what a policy can grant',
  ],

  scene: {
    nodes: [
      { id: 'ana', kind: 'iam-user', label: 'Ana', sublabel: 'IAM user', pos: [0, 2] },
      { id: 'idp', kind: 'iam-policy', label: 'Ana’s policy', sublabel: 'identity-based', pos: [4, 2] },
      { id: 'bnd', kind: 'iam-policy', label: 'Boundary', sublabel: 'permissions boundary', pos: [7.6, 2] },
      { id: 'bp', kind: 'iam-policy', label: 'Bucket policy', sublabel: 'resource-based', pos: [11.2, 2] },
      { id: 's3', kind: 's3', label: 'reports', sublabel: 'S3 bucket', pos: [14.6, 2] },
    ],
    edges: [{ id: 'req', from: 'ana', to: 's3', via: ['idp', 'bnd', 'bp'] }],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'Yes or no?',
      badge: 'setup',
      text:
        'Ana wants to see what’s in the `reports` bucket. In AWS terms, she’s asking to do the action `s3:ListBucket` on that bucket. ' +
        'Every request like this is checked against **policies**, and AWS answers with one decision: **allow** or **deny**. ' +
        'The rules behind that decision are short. Learn them once and Access Denied errors stop being a mystery.',
      metrics: [
        { id: 'decision', label: 'Decision', value: 'Not sure yet' },
        { id: 'why', label: 'Because', value: 'Not sure yet' },
      ],
    },
    {
      // policy-eval-denyallow ("all requests are implicitly denied"), troubleshoot_access-denied
      id: 'default-deny',
      title: 'Rule 1: no means no',
      badge: 'problem',
      text:
        'Ana has no policies yet, and the bucket has none either. Her request is **denied**. ' +
        'By default, **every request is implicitly denied**. The only exception is the account’s root user. ' +
        'Ana’s error says so: “not authorized to perform `s3:ListBucket` … because **no identity-based policy allows** the `s3:ListBucket` action”.',
      callout: { type: 'key-idea', text: 'AWS never assumes yes. Something has to **allow** a request before it can happen.' },
      metrics: [
        { id: 'decision', label: 'Decision', value: 'Deny', tone: 'bad' },
        { id: 'why', label: 'Because', value: 'Nothing allows it' },
      ],
      nodes: { ana: 'highlight' },
      flows: [{ edge: 'req', kind: 'blocked', stopAt: 's3' }],
    },
    {
      // access_policies (Effect, Action, Resource, Condition), access_policies_identity-vs-resource
      id: 'allow',
      title: 'An allow statement',
      badge: 'fix',
      text:
        'We attach a policy to Ana. A policy is a JSON document made of **statements**. Each statement has an **Effect** (`Allow` or `Deny`), a list of **Actions**, and the **Resources** they apply to. ' +
        'An optional **Condition** can say when it applies. Ours says: Effect `Allow`, Action `s3:ListBucket`, Resource `arn:aws:s3:::reports`. ' +
        'Now Ana’s request is allowed.',
      callout: { type: 'key-idea', text: 'A policy attached to a user, group or role is an **identity-based** policy. It says what that identity can do.' },
      metrics: [
        { id: 'decision', label: 'Decision', value: 'Allow', tone: 'good' },
        { id: 'why', label: 'Because', value: 'Ana’s policy allows it' },
      ],
      show: ['idp'],
      nodes: { idp: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'req', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // access_policies_identity-vs-resource ("It doesn't matter whether the Allow is in ..."), access_policies (bucket policies)
      id: 'resource-policy',
      title: 'Policies on the resource',
      badge: 'build',
      text:
        'Policies can also be attached to the **resource** itself. These are **resource-based** policies, and the most common kind is an S3 **bucket policy**. ' +
        'Inside one account, a request is allowed if **at least one** policy statement allows it. It doesn’t matter whether that allow is in Ana’s policy or the bucket’s. ' +
        'So a bucket policy that allows Ana would be enough by itself. (Ours doesn’t mention Ana yet, so her own policy is still what lets her in.)',
      callout: { type: 'watch-out', text: 'Across two AWS accounts it’s stricter: policies in **both** accounts must allow the request, or it fails.' },
      metrics: [
        { id: 'decision', label: 'Decision', value: 'Allow', tone: 'good' },
        { id: 'why', label: 'Because', value: 'At least one policy allows it' },
      ],
      show: ['bp'],
      nodes: { bp: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'req', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // policy-eval-denyallow ("An explicit deny overrides an explicit allow"), troubleshoot_access-denied
      id: 'break-it',
      title: 'Break it: one deny',
      badge: 'break',
      text:
        'The security team adds a statement to the bucket policy: Effect `Deny`, Action `s3:*`, for Ana. Ana’s own policy still says `Allow`. ' +
        'The request is **denied**. An **explicit deny overrides any allow**. If AWS finds even one deny that applies, the final answer is Deny. ' +
        'This time the error ends with: “with an **explicit deny** in a resource-based policy”.',
      callout: { type: 'watch-out', text: 'Adding more allow statements can’t beat a deny. You have to find the deny and change it.' },
      metrics: [
        { id: 'decision', label: 'Decision', value: 'Deny', tone: 'bad' },
        { id: 'why', label: 'Because', value: 'Explicit deny (bucket policy)', tone: 'bad' },
      ],
      nodes: { bp: 'blocked' },
      flows: [{ edge: 'req', kind: 'blocked', stopAt: 'bp' }],
    },
    {
      // troubleshoot_access-denied
      id: 'fix-it',
      title: 'Fix it: read the error',
      badge: 'fix',
      text:
        'The error message tells you which problem you have. “**No** … policy **allows** the action” means nothing allows it: add an allow. ' +
        '“With an **explicit deny** in a … policy” means a deny is in the way, and it even names the type of policy. ' +
        'Here it’s the bucket policy, so the security team narrows their deny to leave Ana out. She’s allowed again.',
      metrics: [
        { id: 'decision', label: 'Decision', value: 'Allow', tone: 'good' },
        { id: 'why', label: 'Because', value: 'Allowed, and no deny', tone: 'good' },
      ],
      nodes: { bp: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'req', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // access_policies_boundaries
      id: 'boundary',
      title: 'A ceiling: permissions boundaries',
      badge: 'build',
      text:
        'Ana’s policy is widened to allow `s3:*`, every S3 action. But her admin also gives her a **permissions boundary**: a policy that sets the **maximum** permissions her identity-based policies can grant. ' +
        'This boundary only allows `s3:ListBucket`. A boundary **doesn’t grant anything** by itself. Ana’s real permissions are only what **both** allow. ' +
        'So she can list the bucket, and nothing else.',
      callout: { type: 'key-idea', text: 'Think of a boundary as a ceiling, not a key. It limits; it never opens.' },
      metrics: [
        { id: 'decision', label: 'Decision', value: 'Allow (list only)', tone: 'good' },
        { id: 'why', label: 'Because', value: 'Policy and boundary both allow it' },
      ],
      show: ['bnd'],
      nodes: { bnd: 'highlight' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'req', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // policy-eval-denyallow (order), access_policies ("SCPs do not grant permissions")
      id: 'bigger-picture',
      title: 'The full checklist',
      badge: 'build',
      text:
        'In bigger setups there are more kinds of policy. Companies using **AWS Organizations** can set service control policies (SCPs), which limit what accounts can do. Like boundaries, **SCPs don’t grant permissions**. ' +
        'AWS checks in this order: first any **deny**, then the Organizations policies, then resource-based policies, identity-based policies, permissions boundaries and session policies.',
      callout: { type: 'try-it', text: 'You don’t need all of these yet. The first three rules cover almost every Access Denied you’ll meet.' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'req', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Three rules',
      badge: 'recap',
      text:
        '**1. Deny wins.** An explicit deny in any policy beats every allow. ' +
        '**2. Then you need an allow**, from an identity-based or a resource-based policy, and nothing that limits it (like a boundary) can be in the way. ' +
        '**3. Otherwise, it’s denied.** Silence means no. When you hit Access Denied, the error message tells you which rule you ran into.',
      callout: { type: 'try-it', text: 'Go back to step 5 and compare its error with the one in step 2.' },
      flows: [
        { edge: 'req', kind: 'request' },
        { edge: 'req', kind: 'response', delayMs: 1900 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'Policy evaluation logic', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html' },
    { title: 'Explicit and implicit denies', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html' },
    { title: 'Policies and permissions in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html' },
    { title: 'Identity-based policies and resource-based policies', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_identity-vs-resource.html' },
    { title: 'IAM JSON policy elements: Effect', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_effect.html' },
    { title: 'Permissions boundaries for IAM entities', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html' },
    { title: 'Troubleshoot access denied error messages', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/troubleshoot_access-denied.html' },
  ],
};

export default lesson;
