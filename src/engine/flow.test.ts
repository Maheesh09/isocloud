import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOUNCE_PX,
  MAX_CYCLE,
  MIN_CYCLE,
  PHASE,
  cycleSeconds,
  easeInOut,
  flowFrame,
  restT,
} from './flow.ts';

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

describe('easeInOut', () => {
  it('runs 0 → 1 through 0.5', () => {
    assert.equal(easeInOut(0), 0);
    assert.equal(easeInOut(1), 1);
    close(easeInOut(0.5), 0.5);
  });
});

describe('cycleSeconds', () => {
  it('is clamped for very short and very long paths', () => {
    assert.equal(cycleSeconds(1), MIN_CYCLE);
    assert.equal(cycleSeconds(100_000), MAX_CYCLE);
  });
  it('grows with path length in between', () => {
    assert.ok(cycleSeconds(300) < cycleSeconds(400));
  });
});

describe('flowFrame: request / response / event', () => {
  for (const kind of ['request', 'response', 'event'] as const) {
    it(`${kind}: starts invisible at 0, reaches the end, then fades`, () => {
      const start = flowFrame(kind, 0, 200);
      assert.equal(start.dist, 0);
      assert.equal(start.opacity, 0);
      const arrive = flowFrame(kind, PHASE.travelEnd, 200);
      close(arrive.dist, 200);
      assert.equal(arrive.opacity, 1);
      const end = flowFrame(kind, 1, 200);
      assert.equal(end.dist, 200);
      close(end.opacity, 0);
      assert.equal(end.hit, false);
    });
  }

  it('ignores stopDist', () => {
    close(flowFrame('request', PHASE.travelEnd, 200, 50).dist, 200);
  });

  it('clamps t outside [0, 1]', () => {
    assert.deepEqual(flowFrame('request', -1, 200), flowFrame('request', 0, 200));
    assert.deepEqual(flowFrame('request', 2, 200), flowFrame('request', 1, 200));
  });
});

describe('flowFrame: blocked', () => {
  it('travels only to the stop node', () => {
    const f = flowFrame('blocked', PHASE.stopArrive, 200, 120);
    close(f.dist, 120);
    assert.equal(f.hit, false);
  });

  it('turns hit and bounces back after arriving', () => {
    const f = flowFrame('blocked', PHASE.bounceEnd, 200, 120);
    assert.equal(f.hit, true);
    close(f.dist, 120 - BOUNCE_PX);
  });

  it('never bounces behind the start of the path', () => {
    const f = flowFrame('blocked', PHASE.bounceEnd, 200, 5);
    close(f.dist, 0);
  });

  it('fades out at the end of the cycle', () => {
    close(flowFrame('blocked', 1, 200, 120).opacity, 0);
  });

  it('defaults stopDist to the full length', () => {
    close(flowFrame('blocked', PHASE.stopArrive, 200).dist, 200);
  });
});

describe('flowFrame: dropped', () => {
  it('stops, then shrinks and fades without bouncing', () => {
    const f = flowFrame('dropped', PHASE.dropEnd, 200, 80);
    assert.equal(f.dist, 80);
    assert.equal(f.hit, true);
    close(f.opacity, 0);
    assert.ok(f.scale < 1);
  });
});

describe('restT', () => {
  it('shows arrived dots fully visible', () => {
    for (const kind of ['request', 'response', 'event', 'blocked', 'dropped'] as const) {
      const f = flowFrame(kind, restT(kind), 200, 100);
      assert.ok(f.opacity > 0.95, `${kind} visible`);
    }
  });
  it('shows blocked and dropped dots as hit', () => {
    assert.equal(flowFrame('blocked', restT('blocked'), 200, 100).hit, true);
    assert.equal(flowFrame('dropped', restT('dropped'), 200, 100).hit, true);
  });
});
