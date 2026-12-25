/**
 * Every lesson must pass validateLesson. Add new lessons to the list below.
 * (Node's test runner can't use import.meta.glob, so lessons are imported explicitly.)
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { validateLesson } from '../engine/validate.ts';
import { MODULES } from './modules.ts';
import { checkQuality } from './quality.ts';
import requestToEc2 from './networking/01-request-to-ec2/lesson.ts';
import privateSubnetsNat from './networking/02-private-subnets-nat/lesson.ts';
import sgVsNacl from './networking/03-security-groups-vs-nacls/lesson.ts';
import route53Dns from './networking/04-route53-dns/lesson.ts';
import peeringEndpoints from './networking/05-peering-and-endpoints/lesson.ts';
import vpcFlowLogs from './networking/06-vpc-flow-logs/lesson.ts';
import interfaceEndpoints from './networking/07-interface-endpoints/lesson.ts';
import ec2Basics from './compute/01-ec2-basics/lesson.ts';
import loadBalancers from './compute/02-load-balancers/lesson.ts';
import autoScaling from './compute/03-auto-scaling/lesson.ts';
import spotInstances from './compute/04-spot-instances/lesson.ts';
import regionsAzs from './cloud-basics/01-regions-and-azs/lesson.ts';
import sharedResponsibility from './cloud-basics/02-shared-responsibility/lesson.ts';
import howYouPay from './cloud-basics/03-how-you-pay/lesson.ts';
import usersGroupsRoles from './iam/01-users-groups-roles/lesson.ts';
import policyEvaluation from './iam/02-policy-evaluation/lesson.ts';
import rolesForServices from './iam/03-roles-for-services/lesson.ts';
import crossAccountRoles from './iam/04-cross-account-roles/lesson.ts';
import s3Basics from './storage/01-s3-basics/lesson.ts';
import ebsSnapshots from './storage/02-ebs-volumes-snapshots/lesson.ts';
import storageClasses from './storage/03-storage-classes-lifecycle/lesson.ts';
import s3AccessControl from './storage/04-s3-access-control/lesson.ts';
import rdsMultiAz from './databases/01-rds-multi-az/lesson.ts';
import readReplicas from './databases/02-read-replicas/lesson.ts';
import dynamodb from './databases/03-dynamodb/lesson.ts';
import dynamodbStreams from './databases/04-dynamodb-streams/lesson.ts';
import lambdaBasics from './serverless/01-lambda-basics/lesson.ts';
import sqsQueues from './serverless/02-sqs-queues/lesson.ts';
import snsFanout from './serverless/03-sns-fanout/lesson.ts';
import eventbridgeRules from './serverless/04-eventbridge-rules/lesson.ts';
import lambdaInAVpc from './serverless/05-lambda-in-a-vpc/lesson.ts';
import s3EventTriggers from './serverless/06-s3-event-triggers/lesson.ts';
import metricsAlarms from './observability/01-metrics-and-alarms/lesson.ts';
import cloudwatchLogs from './observability/02-cloudwatch-logs/lesson.ts';
import threeTierWebApp from './whole-systems/01-three-tier-web-app/lesson.ts';

const lessons = [
  regionsAzs, sharedResponsibility, howYouPay,
  usersGroupsRoles, policyEvaluation, rolesForServices, crossAccountRoles,
  requestToEc2, privateSubnetsNat, sgVsNacl, route53Dns, peeringEndpoints, vpcFlowLogs, interfaceEndpoints, ec2Basics, loadBalancers, autoScaling, spotInstances,
  s3Basics, ebsSnapshots, storageClasses, s3AccessControl,
  rdsMultiAz, readReplicas, dynamodb, dynamodbStreams,
  lambdaBasics, sqsQueues, snsFanout, eventbridgeRules, lambdaInAVpc, s3EventTriggers,
  metricsAlarms, cloudwatchLogs,
  threeTierWebApp];

/** Every string in a value, with its path (e.g. `steps[3].text`), for content checks. */
function strings(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

describe('lesson list', () => {
  it('includes every lesson folder', () => {
    const root = new URL('./', import.meta.url);
    const onDisk = readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .flatMap((m) =>
        readdirSync(new URL(`${m.name}/`, root), { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => `${m.name}/${d.name.replace(/^\d+-/, '')}`),
      )
      .sort();
    const listed = lessons.map((l) => `${l.module}/${l.slug}`).sort();
    assert.deepEqual(listed, onDisk, 'add the new lesson to the list in lessons.test.ts');
  });

  it('gives every lesson in a module its own order number', () => {
    const seen = new Map<string, string>();
    for (const l of lessons) {
      const key = `${l.module}#${l.order}`;
      assert.ok(!seen.has(key), `${l.module}/${l.slug} and ${seen.get(key)} share order ${l.order}`);
      seen.set(key, `${l.module}/${l.slug}`);
    }
  });

  it('records in every lesson file when its facts were checked against AWS docs', () => {
    const root = new URL('./', import.meta.url);
    for (const m of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      for (const d of readdirSync(new URL(`${m.name}/`, root), { withFileTypes: true }).filter((e) => e.isDirectory())) {
        const src = readFileSync(new URL(`${m.name}/${d.name}/lesson.ts`, root), 'utf8');
        assert.match(
          src,
          /Verified[\s\S]{0,300}?\d{4}-\d{2}-\d{2}/,
          `${m.name}/${d.name}: add a "Verified against <AWS guide> on YYYY-MM-DD" note to the header comment`,
        );
      }
    }
  });
});

describe('lessons', () => {
  for (const lesson of lessons) {
    it(`${lesson.module}/${lesson.slug} is valid`, () => {
      assert.deepEqual(validateLesson(lesson), []);
    });
    it(`${lesson.module}/${lesson.slug} meets the teaching-quality bar`, () => {
      assert.deepEqual(checkQuality(lesson), []);
    });
    it(`${lesson.module}/${lesson.slug} belongs to a known module`, () => {
      assert.ok(MODULES.some((m) => m.id === lesson.module));
    });
    it(`${lesson.module}/${lesson.slug} cites official AWS documentation`, () => {
      assert.ok(lesson.sources.length > 0, 'a lesson needs at least one source');
      for (const s of lesson.sources) {
        assert.ok(s.title.trim().length > 0, `source without a title: ${s.url}`);
        assert.match(s.url, /^https:\/\/docs\.aws\.amazon\.com\//, `not an AWS docs URL: ${s.url}`);
      }
      const urls = lesson.sources.map((s) => s.url);
      assert.equal(new Set(urls).size, urls.length, 'duplicate source URL');
    });
    it(`${lesson.module}/${lesson.slug} has no em or en dashes (house style)`, () => {
      // Source titles are AWS's own page titles, so they are left as they are.
      const { sources: _sources, ...text } = lesson;
      for (const [path, str] of strings(text)) {
        assert.doesNotMatch(str, /[–—]/,`dash in ${path}: "${str}"`);
      }
    });
  }
});
