/**
 * Every lesson must pass validateLesson. Add new lessons to the list below.
 * (Node's test runner can't use import.meta.glob, so lessons are imported explicitly.)
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateLesson } from '../engine/validate.ts';
import { MODULES } from './modules.ts';
import requestToEc2 from './networking/01-request-to-ec2/lesson.ts';

const lessons = [requestToEc2];

describe('lessons', () => {
  for (const lesson of lessons) {
    it(`${lesson.module}/${lesson.slug} is valid`, () => {
      assert.deepEqual(validateLesson(lesson), []);
    });
    it(`${lesson.module}/${lesson.slug} belongs to a known module`, () => {
      assert.ok(MODULES.some((m) => m.id === lesson.module));
    });
  }
});
