/**
 * IAM lesson 3: Roles for AWS services (why not access keys on a server, trust policy, permissions
 * policy, instance profile, temporary credentials that rotate).
 *
 * Verified against the IAM User Guide on 2026-12-06. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Handing credentials to the app (from the IAM user's keys, or from the role through the instance
 *   profile) is drawn as an event dot into the server.
 * - The trust and permissions policies are drawn as blocks next to the role they are attached to.
 * - "Someone else" stands for anyone who got hold of a copy of the credentials.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): the app server in a VPC at the back left, the bucket
 * straight along gx from it; the role and its two policies in front of the server; the IAM user
 * with keys and the outsider off to the right.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'iam',
  slug: 'roles-for-services',
  order: 3,
  title: 'Roles for AWS services',
  summary: 'Your app on EC2 needs to use S3. See why access keys on the server are risky, and how a role gives it credentials that expire on their own.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Why storing access keys on a server is risky',
    'What a role’s trust policy and permissions policy each do',
    'How an instance profile hands a role to an EC2 instance',
    'Why temporary credentials limit the damage of a leak',
  ],

  scene: {
    nodes: [
      { id: 'vpc', kind: 'vpc', label: 'VPC', sublabel: '10.0.0.0/16', pos: [0, 0], size: [7, 4] },
      { id: 'app', kind: 'ec2', label: 'App server', sublabel: 'EC2', pos: [3.2, 1.8], parent: 'vpc' },
      { id: 's3', kind: 's3', label: 'uploads', sublabel: 'S3 bucket', pos: [12.4, 1.8] },
      { id: 'appuser', kind: 'iam-user', label: 'app-user', sublabel: 'access keys', pos: [8.4, 4.6] },
      { id: 'thief', kind: 'user', label: 'Someone else', sublabel: 'has a copy', pos: [12.4, 6.4] },
      { id: 'role', kind: 'iam-role', label: 'AppRole', sublabel: 'role', pos: [3.2, 7.4] },
      { id: 'perm', kind: 'iam-policy', label: 'Permissions policy', sublabel: 'read uploads', pos: [7.6, 7.4] },
      { id: 'trust', kind: 'iam-policy', label: 'Trust policy', sublabel: 'EC2 may assume', pos: [3.2, 11.2] },
    ],
    edges: [
      { id: 'read', from: 'app', to: 's3' },
      { id: 'keys', from: 'appuser', to: 'app' },
      { id: 'steal', from: 'thief', to: 's3' },
      { id: 'creds', from: 'role', to: 'app' },
      { id: 'perm', from: 'perm', to: 'role' },
      { id: 'trust', from: 'trust', to: 'role' },
    ],
  },

  steps: [
    {
      // policy-eval-denyallow (default deny, from the previous lesson)
      id: 'the-goal',
      title: 'An app that needs S3',
      badge: 'setup',
      text:
        'Your app runs on an EC2 instance. It needs to read files from an S3 bucket called `uploads`. ' +
        'But the app is a program, not a person, so it can’t type a password. Right now it has no credentials at all, so its requests are **denied**.',
      callout: { type: 'key-idea', text: 'Code that calls AWS needs credentials too, just like a person does.' },
      metrics: [
        { id: 'works', label: 'App can read S3', value: 'No', tone: 'bad' },
        { id: 'creds', label: 'Credentials on server', value: 'None' },
      ],
      flows: [{ edge: 'read', kind: 'blocked', stopAt: 's3' }],
    },
    {
      // id_users (credentials), id_roles_use_switch-role-ec2
      id: 'keys',
      title: 'The shortcut: access keys',
      badge: 'problem',
      text:
        'The quick fix: create an IAM user called `app-user`, give it permission to read the bucket, create **access keys** for it, and save them in a file on the server. ' +
        'The app reads the keys and calls S3. It works. ' +
        'But those are **long-term credentials**, now sitting on a server.',
      metrics: [
        { id: 'works', label: 'App can read S3', value: 'Yes', tone: 'good' },
        { id: 'creds', label: 'Credentials on server', value: 'Long-term keys', tone: 'warn' },
      ],
      show: ['appuser'],
      nodes: { appuser: 'highlight' },
      flows: [
        { edge: 'keys', kind: 'event' },
        { edge: 'read', kind: 'request', delayMs: 900 },
        { edge: 'read', kind: 'response', delayMs: 2200 },
      ],
    },
    {
      // id_users, id_credentials_temp (long-term vs short-term)
      id: 'break-it',
      title: 'Break it: the keys get copied',
      badge: 'break',
      text:
        'A copy of the server, keys and all, gets shared with the wrong people. Now **someone else** has the keys. ' +
        'They can use them from anywhere, as `app-user`, and read your bucket. ' +
        'Long-term keys don’t run out by themselves, so this keeps working until someone notices and removes them.',
      callout: { type: 'watch-out', text: 'Anything stored on a server can end up somewhere you didn’t plan: in a copy, a backup or a code repository.' },
      metrics: [
        { id: 'works', label: 'App can read S3', value: 'Yes', tone: 'good' },
        { id: 'creds', label: 'Credentials on server', value: 'Leaked keys', tone: 'bad' },
      ],
      show: ['thief'],
      nodes: { appuser: 'failed', thief: 'highlight' },
      flows: [
        { edge: 'steal', kind: 'request' },
        { edge: 'steal', kind: 'response', delayMs: 1300, count: 2 },
      ],
    },
    {
      // id_roles, id_roles_use_switch-role-ec2 ("you don't have to distribute long-term credentials")
      id: 'role',
      title: 'Fix it: a role instead',
      badge: 'fix',
      text:
        'We delete `app-user` and its keys, and create a **role** called AppRole. A role has **no long-term credentials** like a password or access keys. ' +
        'Whoever is allowed to use it gets **temporary** credentials instead. ' +
        'With a role, you don’t have to hand out long-term credentials to an EC2 instance at all.',
      metrics: [
        { id: 'works', label: 'App can read S3', value: 'Not yet', tone: 'warn' },
        { id: 'creds', label: 'Credentials on server', value: 'None', tone: 'good' },
      ],
      show: ['role'],
      nodes: { appuser: 'hidden', thief: 'hidden', role: 'highlight' },
      flows: [{ edge: 'read', kind: 'blocked', stopAt: 's3' }],
    },
    {
      // id_roles_terms-and-concepts (trust policy)
      id: 'trust',
      title: 'Who may use the role: the trust policy',
      badge: 'build',
      text:
        'Every role needs a **trust policy**. It lists the principals you **trust** to assume the role. ' +
        'Ours trusts the **EC2 service**, so EC2 can take on AppRole for our instance. Nobody else is allowed to assume it. ' +
        'A trust policy is a resource-based policy, attached to the role itself.',
      show: ['trust'],
      nodes: { appuser: 'hidden', thief: 'hidden', trust: 'highlight' },
      flows: [{ edge: 'trust', kind: 'event' }],
    },
    {
      // id_roles (permissions policies), best-practices (least privilege)
      id: 'permissions',
      title: 'What the role may do: the permissions policy',
      badge: 'build',
      text:
        'The trust policy says **who** can use the role. A **permissions policy** says **what** the role can do. It’s an identity-based policy, like the ones in the last lesson. ' +
        'Ours allows reading from the `uploads` bucket and nothing more. That’s least privilege again: only what the app needs.',
      callout: { type: 'key-idea', text: 'Trust policy: who can wear the hat. Permissions policy: what the hat lets you do.' },
      show: ['perm'],
      nodes: { appuser: 'hidden', thief: 'hidden', perm: 'highlight' },
      flows: [{ edge: 'perm', kind: 'event' }],
    },
    {
      // id_roles_use_switch-role-ec2, id_roles_use_switch-role-ec2_instance-profiles
      id: 'instance-profile',
      title: 'Handing the role to the server',
      badge: 'fix',
      text:
        'To give the role to an instance, you use an **instance profile**. It holds the role, and passes the role’s temporary credentials to apps running on the instance. ' +
        'The app gets them from the instance’s **metadata**, and AWS SDKs can do that for you without any extra code. ' +
        'No keys in files. The app reads the bucket again.',
      metrics: [
        { id: 'works', label: 'App can read S3', value: 'Yes', tone: 'good' },
        { id: 'creds', label: 'Credentials on server', value: 'Temporary', tone: 'good' },
      ],
      nodes: { appuser: 'hidden', thief: 'hidden', role: 'highlight', app: 'highlight' },
      flows: [
        { edge: 'creds', kind: 'event' },
        { edge: 'read', kind: 'request', delayMs: 900 },
        { edge: 'read', kind: 'response', delayMs: 2200 },
      ],
    },
    {
      // id_roles_use_switch-role-ec2 (automatic refresh), id_credentials_temp (expiry)
      id: 'rotation',
      title: 'Credentials that expire',
      badge: 'fix',
      text:
        'The temporary credentials on the instance are **updated automatically** before they expire, so the app always has a working set. ' +
        'Now say someone copies the credentials again. This time they’re short-term. Once they expire, **AWS no longer recognises them**, and the copy stops working.',
      callout: { type: 'key-idea', text: 'A leak is still bad. But a leak that expires on its own is far less damaging than one that works until someone notices.' },
      metrics: [
        { id: 'works', label: 'App can read S3', value: 'Yes', tone: 'good' },
        { id: 'creds', label: 'Credentials on server', value: 'Temporary, refreshed', tone: 'good' },
      ],
      nodes: { appuser: 'hidden', thief: 'highlight' },
      flows: [
        { edge: 'creds', kind: 'event' },
        { edge: 'read', kind: 'request', delayMs: 600 },
        { edge: 'steal', kind: 'blocked', stopAt: 's3', delayMs: 900 },
        { edge: 'read', kind: 'response', delayMs: 1900 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Roles for services, recapped',
      badge: 'recap',
      text:
        'Don’t put **long-term access keys** on a server. Give the instance a **role** instead. ' +
        'The role’s **trust policy** says who may assume it (here, EC2). Its **permissions policy** says what it can do (only what’s needed). ' +
        'An **instance profile** passes the role to the instance, and the app gets **temporary credentials** that refresh and expire on their own.',
      callout: { type: 'try-it', text: 'Go back to step 3, then jump to step 8. Same copied credentials, very different ending.' },
      nodes: { appuser: 'hidden', thief: 'hidden' },
      flows: [
        { edge: 'creds', kind: 'event' },
        { edge: 'read', kind: 'request', delayMs: 900 },
        { edge: 'read', kind: 'response', delayMs: 2200 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'IAM roles', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html' },
    { title: 'Roles terms and concepts', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_terms-and-concepts.html' },
    { title: 'Use an IAM role to grant permissions to applications running on Amazon EC2 instances', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-ec2.html' },
    { title: 'Use instance profiles', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-ec2_instance-profiles.html' },
    { title: 'Temporary security credentials in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp.html' },
    { title: 'IAM users', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_users.html' },
    { title: 'Security best practices in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html' },
  ],
};

export default lesson;
