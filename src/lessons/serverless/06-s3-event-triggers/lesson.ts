/**
 * Serverless lesson 6: running code when a file lands in S3 (S3 event notifications, the notification
 * configuration, Lambda as a destination, the function’s resource-based policy, the event payload,
 * asynchronous at-least-once delivery, the recursive-trigger trap, Lambda recursive loop detection,
 * two buckets or a prefix filter as the fix).
 *
 * Verified against the Amazon S3 User Guide and the AWS Lambda Developer Guide on 2026-12-25.
 * Each AWS statement below matches the page noted next to it in `sources`. Re-verify if you change any
 * claim. Voice: plain and human, no em or en dashes.
 *
 * Deliberately NOT claimed (the pages read for this lesson don’t say it): how many times Lambda retries
 * a failed asynchronous invocation, what error you get if the function’s policy doesn’t allow S3, and the
 * s3:TestEvent message (the S3 page doesn’t say which destinations receive it).
 *
 * Teaching simplifications (visual only, stated correctly in the text):
 * - S3 invoking the function is drawn as an event dot from the bucket to the function. In AWS, Lambda
 *   puts the event in a queue and a separate process runs the function (step 5 says so). The queue
 *   isn’t drawn.
 * - The resource-based policy is drawn as its own block in front of the function. It is attached to the
 *   function; it isn’t a hop on the path.
 * - Writing a thumbnail back into `uploads` (steps 6 and 7) is drawn on its own edge (`back`), on the
 *   same line as the trigger, so the loop reads as a dot going back and forth.
 * - In step 8 only the two-bucket fix is drawn. The prefix-filter fix is in the text.
 *
 * Scene (screen x ∝ gx − gy, y ∝ gx + gy): one row (gy 3) from the customer through the `uploads`
 * bucket and the function to the `thumbnails` bucket; the function’s resource-based policy sits in
 * front of the function.
 */
import type { Lesson } from '../../../engine/types.ts';

const lesson: Lesson = {
  module: 'serverless',
  slug: 's3-event-triggers',
  order: 6,
  title: 'S3 triggers: run code when a file lands',
  summary: 'Let S3 run your code the moment a file arrives. See what S3 sends, who has to allow it, and how one shared bucket can make a function trigger itself.',
  minutes: 9,
  level: 'beginner',
  outcomes: [
    'How an S3 event notification picks events and a destination',
    'Why S3 needs permission in the function’s resource-based policy',
    'What the event tells your function, and why the key needs decoding',
    'How a function can end up triggering itself, and two ways to prevent it',
  ],

  scene: {
    nodes: [
      { id: 'user', kind: 'user', label: 'Customer', sublabel: 'uploads photos', pos: [0, 3] },
      { id: 'uploads', kind: 's3', label: 'uploads', sublabel: 'S3 bucket', pos: [4.5, 3] },
      { id: 'fn', kind: 'lambda', label: 'make-thumbnail', sublabel: 'Lambda function', pos: [9, 3] },
      { id: 'thumbs', kind: 's3', label: 'thumbnails', sublabel: 'S3 bucket', pos: [13.5, 3] },
      { id: 'policy', kind: 'iam-policy', label: 'Function policy', sublabel: 'resource-based', pos: [9, 6.5] },
    ],
    edges: [
      { id: 'put', from: 'user', to: 'uploads' },
      { id: 'trig', from: 'uploads', to: 'fn' },
      // The function writing back into the bucket that triggers it (steps 6 and 7).
      { id: 'back', from: 'fn', to: 'uploads' },
      { id: 'write', from: 'fn', to: 'thumbs' },
    ],
  },

  steps: [
    {
      id: 'the-goal',
      title: 'A thumbnail for every photo',
      badge: 'setup',
      text:
        'Customers upload photos to your `uploads` bucket, and each photo needs a small **thumbnail** in the `thumbnails` bucket. ' +
        'You don’t want a server that keeps asking the bucket “anything new?” You want S3 to tell you the moment a photo arrives, and run some code. ' +
        'The Lambda lesson called this a trigger. Now let’s look inside it.',
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'None yet' },
        { id: 'runs', label: 'Function runs', value: '0' },
      ],
      nodes: { uploads: 'highlight' },
      flows: [{ edge: 'put', kind: 'request', count: 2 }],
    },
    {
      // EventNotifications (notification configuration in the bucket’s notification subresource; destinations SNS, SQS, Lambda, EventBridge), notification-how-to-event-types-and-destinations (s3:ObjectCreated:* regardless of the API)
      id: 'notification',
      title: 'Tell S3 what to report, and where',
      badge: 'build',
      text:
        'S3 does this with **event notifications**. You add a **notification configuration** to the bucket. It says which **events** to report and where to send them. ' +
        'We pick `s3:ObjectCreated:*`, which means any new object, whichever API created it. The destination is the `make-thumbnail` **Lambda function**. ' +
        'S3 can also send notifications to an SNS topic, an SQS queue or Amazon EventBridge. One thing is still missing, though.',
      callout: { type: 'key-idea', text: 'The configuration is stored on the bucket itself. Your function doesn’t go looking for files. S3 sends it the news.' },
      show: ['fn'],
      nodes: { uploads: 'highlight', fn: 'highlight' },
      flows: [{ edge: 'put', kind: 'request' }],
    },
    {
      // with-s3 (S3 needs permission from the function’s resource-based policy; console updates it; otherwise the Lambda API; execution role for S3 access), grant-destinations-permissions-to-s3 (S3 console sets up permissions), permissions-function-services (add-permission with s3.amazonaws.com, lambda:InvokeFunction; aws:SourceAccount because a bucket name can be reused)
      id: 'permission',
      title: 'S3 needs permission to run it',
      badge: 'build',
      text:
        'To invoke your function, S3 needs permission in the function’s **resource-based policy**. It allows `s3.amazonaws.com` to call `lambda:InvokeFunction`, from your bucket. ' +
        'Setting up the trigger in the Lambda or S3 console adds this for you. Otherwise, use the Lambda API, like `aws lambda add-permission`. ' +
        'This is separate from the **execution role**, which gives the function itself access to read and write objects.',
      callout: { type: 'watch-out', text: 'A bucket’s **ARN** (its unique AWS name) has no account ID in it, and if you delete a bucket, another account could create one with the same name. So also limit the permission to your account with `aws:SourceAccount`.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: '1', tone: 'good' },
        { id: 'runs', label: 'Function runs', value: 'One per photo', tone: 'good' },
      ],
      show: ['policy'],
      nodes: { policy: 'highlight', fn: 'highlight' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'trig', kind: 'event', delayMs: 900 },
        { edge: 'write', kind: 'request', delayMs: 2000 },
      ],
    },
    {
      // notification-content-structure (JSON; Records; eventName without the s3: prefix; bucket name; object key URL encoded; size), with-s3 (example event with ObjectCreated:Put)
      id: 'the-event',
      title: 'What the function is told',
      badge: 'build',
      text:
        'S3 runs the function with an **event**: a JSON object with a `Records` list. Each record says what happened (`eventName`, like `ObjectCreated:Put`), when, ' +
        'which bucket (`s3.bucket.name`) and which object (`s3.object.key`, with its `size`). ' +
        'It gives details about the photo, not the photo. Your code reads the bucket and key, fetches the photo, and makes the thumbnail.',
      callout: { type: 'watch-out', text: 'The key arrives **URL encoded**: `red flower.jpg` becomes `red+flower.jpg`. Decode it before you use it.' },
      nodes: { fn: 'highlight' },
      flows: [
        { edge: 'trig', kind: 'event' },
        { edge: 'write', kind: 'request', delayMs: 1300 },
      ],
    },
    {
      // invocation-async (Lambda queues the event, returns, a separate process runs the function), with-s3 (S3 invokes asynchronously), EventNotifications (usually seconds, sometimes a minute or longer; at least once), notification-content-structure (not guaranteed in order; sequencer for the same key only)
      id: 'delivery',
      title: 'Soon, at least once, any order',
      badge: 'build',
      text:
        'S3 invokes the function **asynchronously**. Lambda puts the event in a queue and answers S3 straight away, and a separate process runs your function. ' +
        'Notifications usually arrive within seconds, but sometimes take a minute or longer. They’re designed to be delivered **at least once**, and they aren’t guaranteed to arrive in the order things happened. ' +
        'So make handling the same photo twice harmless.',
      callout: { type: 'key-idea', text: 'Records for `PUT` and `DELETE` requests carry a **sequencer** value. For two events on the **same key**, the larger `sequencer` happened later. It can’t order events on different keys.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'All of them', tone: 'good' },
        { id: 'runs', label: 'Function runs', value: 'One per photo, rarely two', tone: 'good' },
      ],
      nodes: { fn: 'highlight' },
      flows: [
        { edge: 'put', kind: 'request', count: 2 },
        { edge: 'trig', kind: 'event', delayMs: 900, count: 2 },
        { edge: 'write', kind: 'request', delayMs: 2000, count: 2 },
      ],
    },
    {
      // with-s3 and notification-how-to-event-types-and-destinations (function writing to the bucket that triggers it indirectly triggers itself, in a loop)
      id: 'break-it',
      title: 'Break it: one bucket for everything',
      badge: 'break',
      text:
        'A teammate tidies up: “Why two buckets?” Now the function saves each thumbnail into `uploads` too. ' +
        'But a thumbnail is a new object, so S3 sends another `ObjectCreated` event and runs the function again, on the thumbnail. ' +
        'That makes a thumbnail of the thumbnail, which runs it again. The function is **triggering itself**, in a loop.',
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'Thumbnails of thumbnails', tone: 'bad' },
        { id: 'runs', label: 'Function runs', value: 'Again and again', tone: 'bad' },
      ],
      nodes: { fn: 'failed', uploads: 'highlight', thumbs: 'dim', policy: 'dim' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'trig', kind: 'event', delayMs: 800 },
        { edge: 'back', kind: 'request', delayMs: 1600 },
        { edge: 'trig', kind: 'event', delayMs: 2400 },
        { edge: 'back', kind: 'request', delayMs: 3200 },
      ],
    },
    {
      // invocation-recursion (detects loops with S3; about 16 invocations in the same chain; stops the next one and notifies you; event to DLQ or destination; on by default, no charge; needs a supported SDK version)
      id: 'loop-detection',
      title: 'Lambda steps in',
      badge: 'problem',
      text:
        'Lambda has **recursive loop detection**, and it covers loops through S3. If a function is invoked about **16 times** in the same chain of requests, Lambda stops the next invocation and notifies you. ' +
        'If the function has a dead-letter queue or an on-failure destination, the stopped event goes there. ' +
        'It’s on by default, at no charge, but it only works if your function uses a supported AWS SDK version.',
      callout: { type: 'watch-out', text: 'Loop detection is a safety net. By the time it steps in, the loop has already run many times, and the function still writes where its trigger is watching.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'Piling up', tone: 'bad' },
        { id: 'runs', label: 'Function runs', value: 'Stopped by Lambda', tone: 'warn' },
      ],
      nodes: { fn: 'blocked', thumbs: 'dim', policy: 'dim' },
      flows: [
        { edge: 'trig', kind: 'event' },
        { edge: 'back', kind: 'request', delayMs: 800 },
        { edge: 'trig', kind: 'blocked', stopAt: 'fn', delayMs: 1600 },
      ],
    },
    {
      // with-s3 and notification-how-to-event-types-and-destinations (use two buckets, or a prefix for incoming objects), notification-how-to-filtering (prefix and suffix filters; no * wildcard; no overlap for the same event type)
      id: 'fix-it',
      title: 'Fix it: two buckets, or a prefix',
      badge: 'fix',
      text:
        'The real fix is to make sure the function’s output never matches its own trigger. AWS suggests two ways. ' +
        'Use **two buckets**: the function writes to `thumbnails`, which has no trigger. Or keep one bucket and give the trigger a **prefix filter**, like `incoming/`, so only new uploads there run the function, and save thumbnails under a different prefix. ' +
        'We go back to two buckets.',
      callout: { type: 'key-idea', text: 'Filters can match a key’s **prefix** and **suffix**, like `incoming/` and `.jpg`. You can’t use a `*` wildcard, and filters for the same event type can’t overlap.' },
      metrics: [
        { id: 'thumbs', label: 'Thumbnails made', value: 'One per photo', tone: 'good' },
        { id: 'runs', label: 'Function runs', value: 'One per photo', tone: 'good' },
      ],
      nodes: { thumbs: 'highlight', fn: 'highlight' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'trig', kind: 'event', delayMs: 900 },
        { edge: 'write', kind: 'request', delayMs: 2000 },
      ],
    },
    {
      // all sources
      id: 'recap',
      title: 'S3 triggers, recapped',
      badge: 'recap',
      text:
        '**Event notifications** let S3 tell other services when something happens in a bucket. A **notification configuration** picks the events and the destination. ' +
        'S3 needs permission in the function’s **resource-based policy** to invoke it. The **event** names the bucket and the URL encoded key. ' +
        'Delivery is asynchronous, **at least once**, and not always in order. Never let a function write where its own trigger is watching: loop detection is only a safety net, so use two buckets or a prefix filter.',
      callout: { type: 'try-it', text: 'Go back to step 6 and follow one photo around the loop. Which object starts each new run?' },
      flows: [
        { edge: 'put', kind: 'request' },
        { edge: 'trig', kind: 'event', delayMs: 900 },
        { edge: 'write', kind: 'request', delayMs: 2000 },
      ],
    },
  ],

  // All read and checked on 2026-12-25.
  sources: [
    { title: 'Amazon S3 Event Notifications', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html' },
    { title: 'Event notification types and destinations', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/notification-how-to-event-types-and-destinations.html' },
    { title: 'Configuring event notifications using object key name filtering', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/notification-how-to-filtering.html' },
    { title: 'Event message structure', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/notification-content-structure.html' },
    { title: 'Granting permissions to publish event notification messages to a destination', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/grant-destinations-permissions-to-s3.html' },
    { title: 'Process Amazon S3 event notifications with Lambda', url: 'https://docs.aws.amazon.com/lambda/latest/dg/with-s3.html' },
    { title: 'Granting Event Function access to AWS services', url: 'https://docs.aws.amazon.com/lambda/latest/dg/permissions-function-services.html' },
    { title: 'Invoking a Lambda Event Function asynchronously', url: 'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async.html' },
    { title: 'Use Lambda recursive loop detection to prevent infinite loops', url: 'https://docs.aws.amazon.com/lambda/latest/dg/invocation-recursion.html' },
  ],
};

export default lesson;
