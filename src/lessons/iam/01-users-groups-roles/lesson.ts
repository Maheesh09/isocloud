/**
 * IAM lesson 1: Users, groups and roles (root user, IAM users, groups, policies, roles, least
 * privilege, temporary credentials for people).
 *
 * Verified against the IAM User Guide on 2026-12-06. Each AWS statement below matches the page
 * noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - Joining a group and attaching a policy are drawn as event dots into the group block.
 * - Requests are drawn straight from a person to the bucket; in AWS, IAM checks them on the way.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): people in a column on the left (root, Ana, Ben), the
 * group and its policy in front of them, the bucket on the right, and the role with its outside
 * auditor along the back.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'iam',
  slug: 'users-groups-roles',
  order: 1,
  title: 'Users, groups and roles',
  summary: 'Give your team access to AWS without sharing one password: who gets an IAM user, what a group is for, and when to use a role.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'Why you shouldn’t use the root user every day',
    'What an IAM user is, and what it can do on day one',
    'How groups and policies hand out permissions',
    'What “least privilege” means in practice',
    'What a role is, and why its credentials don’t last',
  ],

  scene: {
    nodes: [
      { id: 'root', kind: 'iam-user', label: 'Root user', sublabel: 'full access', pos: [2, -1] },
      { id: 'ana', kind: 'iam-user', label: 'Ana', sublabel: 'developer', pos: [2, 3] },
      { id: 'ben', kind: 'iam-user', label: 'Ben', sublabel: 'developer', pos: [2, 6] },
      { id: 'dev', kind: 'iam-group', label: 'Developers', sublabel: 'user group', pos: [6.5, 8] },
      { id: 'pol', kind: 'iam-policy', label: 'ReadReports', sublabel: 'policy', pos: [6.5, 11.5] },
      { id: 's3', kind: 's3', label: 'Reports bucket', sublabel: 'S3', pos: [13, 3] },
      { id: 'auditor', kind: 'user', label: 'Auditor', sublabel: 'outside firm', pos: [5.5, -4.5] },
      { id: 'role', kind: 'iam-role', label: 'AuditorRole', sublabel: 'role', pos: [9.5, -1.5] },
    ],
    edges: [
      { id: 'ana', from: 'ana', to: 's3' },
      { id: 'ben', from: 'ben', to: 's3' },
      { id: 'join-a', from: 'ana', to: 'dev' },
      { id: 'join-b', from: 'ben', to: 'dev' },
      { id: 'attach', from: 'pol', to: 'dev' },
      { id: 'assume', from: 'auditor', to: 'role' },
      { id: 'audit', from: 'role', to: 's3' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'One account, a whole team',
      badge: 'setup',
      text:
        'You’ve just created an AWS account. You signed it up with an email address and a password, and that sign-in is the account’s **root user**. ' +
        'Now two developers, Ana and Ben, need to read files in your reports bucket. ' +
        'The quick idea is to share the root password with them. Let’s see why that’s a bad idea, and what to do instead.',
      callout: { type: 'key-idea', text: 'IAM (Identity and Access Management) is how you decide **who** can do **what** in your AWS account.' },
      metrics: [
        { id: 'ana', label: 'Ana can read reports', value: 'No', tone: 'bad' },
        { id: 'ben', label: 'Ben can read reports', value: 'No', tone: 'bad' },
      ],
      show: ['root'],
      nodes: { root: 'highlight' },
    },
    {
      // id_root-user
      id: 'root',
      title: 'Keep the root user locked away',
      badge: 'problem',
      text:
        'The root user has **complete access to every AWS service and resource** in the account. It can do anything. ' +
        'AWS strongly recommends that you **don’t use the root user for everyday tasks**, and only use it for the few jobs that really need it. ' +
        'Sharing its password would hand that power to everyone.',
      callout: { type: 'watch-out', text: 'Never share the root user’s password. Give each person their own sign-in instead.' },
      nodes: { root: 'failed' },
    },
    {
      // id_users ("no permissions to do anything")
      id: 'iam-user',
      title: 'An IAM user for Ana',
      badge: 'build',
      text:
        'So we create an **IAM user** for Ana. An IAM user is an identity you create in your account, made up of a name and credentials, like a password. ' +
        'Ana signs in and tries to open the reports bucket. **Access denied.** ' +
        'That’s on purpose: a new IAM user starts with **no permissions** to do anything.',
      show: ['ana'],
      nodes: { ana: 'highlight' },
      flows: [{ edge: 'ana', kind: 'blocked', stopAt: 's3' }],
    },
    {
      // id_groups, access_policies
      id: 'group',
      title: 'A group with a policy',
      badge: 'fix',
      text:
        'Permissions come from **policies**: documents that say which actions are allowed on which resources. ' +
        'We write a policy called `ReadReports` that allows reading the reports bucket. We attach it to a **user group** called Developers, and add Ana to the group. ' +
        'Every user in a group gets the group’s permissions, so now Ana can read the reports.',
      callout: { type: 'key-idea', text: 'A user group is just a collection of IAM users. Attach permissions once to the group, not separately to every person.' },
      metrics: [
        { id: 'ana', label: 'Ana can read reports', value: 'Yes', tone: 'good' },
        { id: 'ben', label: 'Ben can read reports', value: 'No', tone: 'bad' },
      ],
      show: ['dev', 'pol'],
      nodes: { dev: 'highlight', pol: 'highlight' },
      flows: [
        { edge: 'attach', kind: 'event' },
        { edge: 'join-a', kind: 'event', delayMs: 500 },
        { edge: 'ana', kind: 'request', delayMs: 1300 },
        { edge: 'ana', kind: 'response', delayMs: 2600 },
      ],
    },
    {
      // id_groups ("can't be nested")
      id: 'second-user',
      title: 'Ben joins the team',
      badge: 'build',
      text:
        'Ben gets his own IAM user too, and we add him to the Developers group. That’s all. He gets the same access as Ana, without anyone touching the policy. ' +
        'When the team grows to twenty people, it’s still just “add them to the group”.',
      callout: { type: 'watch-out', text: 'Groups hold users only. A group can’t contain another group.' },
      metrics: [
        { id: 'ana', label: 'Ana can read reports', value: 'Yes', tone: 'good' },
        { id: 'ben', label: 'Ben can read reports', value: 'Yes', tone: 'good' },
      ],
      show: ['ben'],
      nodes: { ben: 'highlight' },
      flows: [
        { edge: 'join-b', kind: 'event' },
        { edge: 'ben', kind: 'request', delayMs: 800 },
        { edge: 'ana', kind: 'request', delayMs: 1100 },
        { edge: 'ben', kind: 'response', delayMs: 2100 },
        { edge: 'ana', kind: 'response', delayMs: 2400 },
      ],
    },
    {
      // best-practices (least privilege)
      id: 'break-it',
      title: 'Break it: access that outlives the job',
      badge: 'break',
      text:
        'Months later, Ben moves to the marketing team. Nobody removes him from the Developers group. ' +
        'So Ben can **still** read every report, even though his new job doesn’t need them. Nothing has failed, which is exactly why nobody notices.',
      callout: { type: 'watch-out', text: 'Permissions pile up quietly. Extra access isn’t harmless: it’s more that can go wrong if an account is misused.' },
      metrics: [
        { id: 'ana', label: 'Ana can read reports', value: 'Yes', tone: 'good' },
        { id: 'ben', label: 'Ben can read reports', value: 'Yes (shouldn’t)', tone: 'bad' },
      ],
      nodes: { ben: 'failed' },
      flows: [
        { edge: 'ben', kind: 'request' },
        { edge: 'ben', kind: 'response', delayMs: 1400 },
      ],
    },
    {
      // best-practices ("grant only the permissions required to perform a task")
      id: 'fix-it',
      title: 'Fix it: least privilege',
      badge: 'fix',
      text:
        'We remove Ben from the Developers group. His user loses the group’s permissions, and his request is denied. ' +
        'This is the idea AWS calls **least privilege**: grant only the permissions needed to do a task, and take them away when the task changes.',
      metrics: [
        { id: 'ana', label: 'Ana can read reports', value: 'Yes', tone: 'good' },
        { id: 'ben', label: 'Ben can read reports', value: 'No', tone: 'good' },
      ],
      nodes: { dev: 'highlight' },
      flows: [
        { edge: 'ben', kind: 'blocked', stopAt: 's3' },
        { edge: 'ana', kind: 'request', delayMs: 400 },
        { edge: 'ana', kind: 'response', delayMs: 1800 },
      ],
    },
    {
      // id_roles
      id: 'role',
      title: 'A role: borrowed access',
      badge: 'build',
      text:
        'An outside auditor needs to read the reports for one week. Instead of a new IAM user, we create a **role** called AuditorRole, with permission to read the bucket. ' +
        'A role isn’t tied to one person. It can be taken on (**assumed**) by whoever needs it, and has no password or access keys of its own. ' +
        'When the auditor assumes it, they get **temporary credentials** for that session.',
      callout: { type: 'key-idea', text: 'User: a fixed identity for one person. Role: a set of permissions anyone allowed can step into, for a while.' },
      show: ['auditor', 'role'],
      nodes: { role: 'highlight', auditor: 'highlight' },
      flows: [
        { edge: 'assume', kind: 'event' },
        { edge: 'audit', kind: 'request', delayMs: 900 },
        { edge: 'audit', kind: 'response', delayMs: 2200 },
      ],
    },
    {
      // id_credentials_temp, best-practices, id_users
      id: 'temporary',
      title: 'Why temporary is better',
      badge: 'build',
      text:
        'Temporary credentials are **short-term**. They can last from a few minutes to several hours, and after they expire AWS no longer recognises them. ' +
        'That’s why AWS recommends that **people** sign in through an identity provider (called federation) and use temporary credentials, rather than having IAM users with long-term passwords and keys.',
      callout: { type: 'try-it', text: 'In this lesson Ana and Ben got IAM users to keep things simple. In a real company, they’d usually sign in through your identity provider instead.' },
      nodes: { role: 'highlight' },
      flows: [
        { edge: 'assume', kind: 'event' },
        { edge: 'audit', kind: 'request', delayMs: 900 },
        { edge: 'audit', kind: 'response', delayMs: 2200 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Who gets what',
      badge: 'recap',
      text:
        'Lock away the **root user**. Give people their own identities, which start with **no permissions**. ' +
        'Attach **policies** to **groups**, add people to the groups, and remove them when their job changes (**least privilege**). ' +
        'Use **roles** for access that’s borrowed for a while: they hand out **temporary credentials** that expire.',
      callout: { type: 'try-it', text: 'Go back to step 6. Nothing looks broken there, and that’s what makes it dangerous.' },
      flows: [
        { edge: 'ana', kind: 'request' },
        { edge: 'ana', kind: 'response', delayMs: 1400 },
        { edge: 'audit', kind: 'request', delayMs: 500 },
        { edge: 'audit', kind: 'response', delayMs: 1900 },
      ],
    },
  ],

  // All read and checked on 2026-12-06.
  sources: [
    { title: 'AWS account root user', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_root-user.html' },
    { title: 'IAM users', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_users.html' },
    { title: 'IAM user groups', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_groups.html' },
    { title: 'IAM roles', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html' },
    { title: 'Temporary security credentials in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp.html' },
    { title: 'Security best practices in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html' },
    { title: 'Policies and permissions in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html' },
  ],
};

export default lesson;
