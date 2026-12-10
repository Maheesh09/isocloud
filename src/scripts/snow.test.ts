import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { flakeCount, makeFlakes, parseSnowPref, resolveSnow } from './snow.ts';

/** Small seeded generator so tests are repeatable. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('parseSnowPref', () => {
  it('accepts on and off', () => {
    assert.equal(parseSnowPref('on'), 'on');
    assert.equal(parseSnowPref('off'), 'off');
  });
  it('treats anything else as no choice', () => {
    for (const bad of [null, undefined, '', 'ON', 'yes', 1, true]) assert.equal(parseSnowPref(bad), null);
  });
});

describe('resolveSnow', () => {
  it('snows by default in December and January only', () => {
    assert.equal(resolveSnow(null, new Date(2026, 11, 11)), 'on');
    assert.equal(resolveSnow(null, new Date(2027, 0, 20)), 'on');
    assert.equal(resolveSnow(null, new Date(2027, 1, 1)), 'off');
    assert.equal(resolveSnow(null, new Date(2027, 6, 4)), 'off');
  });
  it('always follows a saved choice', () => {
    assert.equal(resolveSnow('off', new Date(2026, 11, 25)), 'off');
    assert.equal(resolveSnow('on', new Date(2027, 6, 4)), 'on');
  });
});

describe('flakeCount', () => {
  it('stays sparse: 16 on phones, at most 42 on wide screens', () => {
    assert.equal(flakeCount(320), 16);
    assert.equal(flakeCount(1440), 30);
    assert.equal(flakeCount(3840), 42);
  });
});

describe('makeFlakes', () => {
  const flakes = makeFlakes(200, seeded(7));

  it('makes the number asked for', () => {
    assert.equal(flakes.length, 200);
    assert.equal(makeFlakes(0).length, 0);
  });

  it('keeps every flake small, soft and slow', () => {
    for (const f of flakes) {
      assert.ok(f.left >= 0 && f.left < 100, `left ${f.left}`);
      assert.ok(f.size >= 2 && f.size <= 5.5, `size ${f.size}`);
      assert.ok(f.opacity >= 0.35 && f.opacity <= 0.8, `opacity ${f.opacity}`);
      assert.ok(f.fall >= 8 && f.fall <= 26, `fall ${f.fall}s`);
      assert.ok(f.delay <= 0 && f.delay >= -f.fall, `delay ${f.delay}`);
      assert.ok(f.drift >= 12 && f.drift <= 36, `drift ${f.drift}`);
      assert.ok(f.sway >= 4 && f.sway <= 8, `sway ${f.sway}`);
    }
  });

  it('makes bigger flakes fall faster, like nearer ones', () => {
    const near = flakes.filter((f) => f.size > 4.5);
    const far = flakes.filter((f) => f.size < 3);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    assert.ok(avg(near.map((f) => f.fall)) < avg(far.map((f) => f.fall)));
  });
});
