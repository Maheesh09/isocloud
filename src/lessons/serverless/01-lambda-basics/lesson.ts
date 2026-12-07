/**
 * Serverless lesson 1: AWS Lambda basics (functions, triggers, execution role, cold and warm starts,
 * scaling with execution environments, timeouts, memory and CPU, no shared state).
 *
 * Verified against the AWS Lambda Developer Guide on 2026-12-07. Each AWS statement below matches the
 * page noted next to it in `sources`. Re-verify if you change any claim.
 * Voice: plain and human, no em or en dashes.
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - The function's extra execution environments (step 5) are drawn as extra Lambda blocks.
 * - Only the first environment is drawn writing to the thumbnails bucket; in AWS every environment
 *   runs the same code and writes there too.
 * - The upload event from S3 to the function is drawn as a direct path.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): the uploads bucket at the front, the function's execution
 * environments in a row behind it (one straight behind, one to each side), and the thumbnails bucket
 * at the back. The person uploading stands off to the front right.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'serverless',
  slug: 'lambda-basics',
  order: 1,
  title: 'Lambda: code without servers',
  summary: 'Run code only when something happens, with no server to look after. See cold starts, automatic scaling, and the timeout that catches everyone once.',
  minutes: 10,
  level: 'beginner',
  outcomes: [
    'What a Lambda function is, and what triggers it',
    'Why the first call can be slower (a cold start)',
    'How Lambda scales by adding execution environments',
    'How timeout and memory settings affect your function',
  ],

  scene: {
    nodes: [
      { id: 'thumbs', kind: 's3', label: 'thumbnails', sublabel: 'S3 bucket', pos: [6, 0.5] },
      { id: 'l1', kind: 'lambda', label: 'make-thumbnail', sublabel: 'environment 2', pos: [2, 5] },
      { id: 'l2', kind: 'lambda', label: 'make-thumbnail', sublabel: 'Lambda function', pos: [6, 5] },
      { id: 'l3', kind: 'lambda', label: 'make-thumbnail', sublabel: 'environment 3', pos: [10, 5] },
      { id: 'uploads', kind: 's3', label: 'uploads', sublabel: 'S3 bucket', pos: [6, 10] },
      { id: 'user', kind: 'user', label: 'Customer', sublabel: 'uploads photos', pos: [13, 12.5] },
    ],
    edges: [
      { id: 'put', from: 'user', to: 'uploads' },
      { id: 'trig1', from: 'uploads', to: 'l1' },
      { id: 'trig2', from: 'uploads', to: 'l2' },
      { id: 'trig3', from: 'uploads', to: 'l3' },
      { id: 'write', from: 'l2', to: 'thumbs' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'A small job, now and then',
      badge: 'setup',
      text:
        'Customers upload photos to your `uploads` bucket, and every photo needs a small **thumbnail**. ' +
        'Uploads come in bursts: none for an hour, then fifty at once. You could keep a server running all day just in case, but it would sit idle most of the time.',
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'None yet' },
        { id: 'wait', label: 'Waiting for a server', value: 'Always on', tone: 'warn' },
      ],
      nodes: { user: 'highlight' },
      flows: [{ edge: 'put', kind: 'request', count: 2 }],
    },
    {
      // welcome (run code without provisioning or managing servers; pay for resources used; per request + GB-seconds), concepts-basics (runs in response to events)
      id: 'lambda',
      title: 'A function instead of a server',
      badge: 'build',
      text:
        'With **AWS Lambda** you run code without provisioning or managing servers. You write a **function**: a piece of code that runs in response to events. ' +
        'You pay only for the resources you use: per request, plus the time your code runs (measured in GB-seconds). No requests, nothing running.',
      callout: { type: 'key-idea', text: 'There are still servers somewhere. They’re just Lambda’s job, not yours.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'None yet' },
        { id: 'wait', label: 'Waiting for a server', value: 'Nothing running', tone: 'good' },
      ],
      show: ['l2', 'thumbs'],
      nodes: { l2: 'highlight' },
    },
    {
      // welcome (triggers: S3, SQS, API Gateway, EventBridge...), lambda-intro-execution-role (grants access; Lambda assumes it)
      id: 'trigger',
      title: 'A trigger and a role',
      badge: 'build',
      text:
        'You connect a **trigger**: when a photo lands in `uploads`, S3 sends an event that runs your function. Other services can trigger functions too, like Amazon SQS and API Gateway. ' +
        'The function needs permission to read photos and write thumbnails. That comes from its **execution role**, an IAM role that Lambda assumes whenever the function runs.',
      callout: { type: 'try-it', text: 'This is the “roles for AWS services” idea from the IAM module: no access keys inside your code.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: '1', tone: 'good' },
        { id: 'wait', label: 'Waiting for a server', value: 'Nothing running', tone: 'good' },
      ],
      nodes: { l2: 'highlight', uploads: 'highlight' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'trig2', kind: 'event', delayMs: 900 },
        { edge: 'write', kind: 'request', delayMs: 2000 },
      ],
    },
    {
      // concepts-basics (new execution environment on first invoke; cold start adds latency; warm start reuses)
      id: 'cold-start',
      title: 'Cold start, warm start',
      badge: 'build',
      text:
        'When the function is first invoked, Lambda creates a new **execution environment** for it and loads your code. That setup adds time to the request, and it’s often called a **cold start**. ' +
        'The next photo can reuse the same environment, so it skips the setup. That’s a **warm start**, and it’s faster.',
      callout: { type: 'watch-out', text: 'You’re charged for the setup time too. Keep start-up work small: load only what the function needs.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: '3', tone: 'good' },
        { id: 'wait', label: 'First photo', value: 'Cold start, a bit slower', tone: 'warn' },
      ],
      nodes: { l2: 'highlight' },
      flows: [
        { edge: 'trig2', kind: 'event' },
        { edge: 'write', kind: 'request', delayMs: 1600 },
        { edge: 'trig2', kind: 'event', delayMs: 2200 },
        { edge: 'write', kind: 'request', delayMs: 2900 },
      ],
    },
    {
      // lambda-concurrency (separate environment per concurrent request; 1,000 default account limit), welcome (one request per environment at a time)
      id: 'scale',
      title: 'Fifty photos at once',
      badge: 'build',
      text:
        'A customer uploads fifty photos at the same moment. One environment handles **one request at a time**, so Lambda creates a separate environment for each request that runs at the same time. You don’t configure anything. ' +
        'By default, an account can run up to **1,000** of these at once in each Region.',
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: '53', tone: 'good' },
        { id: 'wait', label: 'Environments running', value: 'One per photo', tone: 'good' },
      ],
      show: ['l1', 'l3'],
      nodes: { l1: 'highlight', l2: 'highlight', l3: 'highlight' },
      flows: [
        { edge: 'put', kind: 'request', count: 3 },
        { edge: 'trig1', kind: 'event', delayMs: 900 },
        { edge: 'trig2', kind: 'event', delayMs: 900 },
        { edge: 'trig3', kind: 'event', delayMs: 900 },
      ],
    },
    {
      // configuration-timeout (default 3 seconds), lambda-runtime-environment (times out: environment is reset)
      id: 'break-it',
      title: 'Break it: the big photos',
      badge: 'break',
      text:
        'A photographer uploads huge, high-resolution photos. Resizing each one takes several seconds. But a function’s **timeout** is **3 seconds** by default. ' +
        'The function runs out of time before it finishes, Lambda stops it and resets the environment, and no thumbnail is written.',
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'Missing', tone: 'bad' },
        { id: 'wait', label: 'Function result', value: 'Timed out', tone: 'bad' },
      ],
      nodes: { l1: 'dim', l3: 'dim', l2: 'failed' },
      flows: [
        { edge: 'trig2', kind: 'event' },
        { edge: 'write', kind: 'dropped', delayMs: 1300 },
      ],
    },
    {
      // configuration-timeout (raise the timeout), configuration-memory (128 MB to 10,240 MB; CPU in proportion to memory)
      id: 'fix-it',
      title: 'Fix it: more time, more power',
      badge: 'fix',
      text:
        'You raise the function’s timeout to **30 seconds**, so it has room to finish. You also raise its **memory**, which you can set from 128 MB up to 10,240 MB. ' +
        'Lambda gives a function **CPU power in proportion to its memory**, so more memory also means a faster resize.',
      callout: { type: 'key-idea', text: 'Set the timeout from how long the work really takes, with some room to spare. Not too tight, not huge.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'All of them', tone: 'good' },
        { id: 'wait', label: 'Function result', value: 'Success', tone: 'good' },
      ],
      nodes: { l1: 'dim', l3: 'dim', l2: 'highlight' },
      flows: [
        { edge: 'trig2', kind: 'event' },
        { edge: 'write', kind: 'request', delayMs: 1600 },
      ],
    },
    {
      // welcome (each invocation runs independently, no shared state), lambda-runtime-environment (/tmp kept while frozen; don't assume the environment persists)
      id: 'no-state',
      title: 'Don’t keep anything inside',
      badge: 'build',
      text:
        'Each invocation runs **independently**, with no shared state. A file your function saves in its environment might still be there next time, if the environment is reused. Or it might not. ' +
        'So never rely on it. Anything that has to last goes somewhere that lasts, like the `thumbnails` bucket or a DynamoDB table.',
      nodes: { l1: 'dim', l3: 'dim', thumbs: 'highlight' },
      flows: [
        { edge: 'trig2', kind: 'event' },
        { edge: 'write', kind: 'request', delayMs: 1300 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'Lambda, recapped',
      badge: 'recap',
      text:
        'A **Lambda function** is code that runs when an event **triggers** it, with no server for you to manage. You pay per request and for the time it runs. ' +
        'Its **execution role** gives it permissions. The first call may be a **cold start**. Lambda **scales** by adding environments, one request each. ' +
        'Set the **timeout** and **memory** to fit the work, and keep anything that must last outside the function.',
      callout: { type: 'try-it', text: 'Go back to step 6. What timeout would you pick if a resize takes 8 seconds?' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'trig2', kind: 'event', delayMs: 900 },
        { edge: 'write', kind: 'request', delayMs: 2000 },
      ],
      nodes: { l1: 'dim', l3: 'dim' },
    },
  ],

  // All read and checked on 2026-12-07.
  sources: [
    { title: 'What is AWS Lambda?', url: 'https://docs.aws.amazon.com/lambda/latest/dg/welcome.html' },
    { title: 'How Lambda works', url: 'https://docs.aws.amazon.com/lambda/latest/dg/concepts-basics.html' },
    { title: 'Understanding the Lambda execution environment lifecycle', url: 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html' },
    { title: 'Understanding Lambda Event Function scaling', url: 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html' },
    { title: 'Configure Lambda Event Function timeout', url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html' },
    { title: 'Configure Lambda Event Function memory', url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html' },
    { title: 'Defining Lambda Event Function permissions with an execution role', url: 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-intro-execution-role.html' },
  ],
};

export default lesson;
