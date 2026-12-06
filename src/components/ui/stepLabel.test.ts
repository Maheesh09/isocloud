import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { stepLabel } from './stepLabel.ts';

describe('stepLabel', () => {
  it('capitalises the first word only', () => {
    assert.equal(stepLabel('route-table'), 'Route table');
    assert.equal(stepLabel('round-trip'), 'Round trip');
  });
  it('keeps known acronyms upper case anywhere', () => {
    assert.equal(stepLabel('igw'), 'IGW');
    assert.equal(stepLabel('public-ip'), 'Public IP');
    assert.equal(stepLabel('nacl'), 'NACL');
  });
  it('handles stray dashes', () => {
    assert.equal(stepLabel('-the--goal-'), 'The goal');
  });
});
