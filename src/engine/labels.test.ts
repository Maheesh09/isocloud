import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PILL, pillBox, pillCorners, textWidth } from './labels.ts';

describe('textWidth', () => {
  it('scales with character count and font size', () => {
    assert.equal(textWidth('abcd', 10), 4 * 10 * PILL.charW);
    assert.equal(textWidth('', 10), 0);
  });

  it('counts unicode characters, not UTF-16 units', () => {
    assert.equal(textWidth('λ', 10), textWidth('a', 10));
  });
});

describe('pillBox', () => {
  const anchor = { x: 100, y: 50 };

  it('centres under the anchor with a gap', () => {
    const b = pillBox(anchor, 'Web server');
    assert.equal(b.cx, 100);
    assert.equal(b.x + b.width / 2, 100);
    assert.equal(b.y, 50 + PILL.offset);
  });

  it('fits the longer of the two lines plus padding', () => {
    const short = pillBox(anchor, 'EC2', '10.0.1.10');
    assert.equal(short.width, Math.ceil(textWidth('10.0.1.10', PILL.subSize) + PILL.padX * 2));
    const long = pillBox(anchor, 'A very long label', 'x');
    assert.equal(long.width, Math.ceil(textWidth('A very long label', PILL.labelSize) + PILL.padX * 2));
  });

  it('is one line tall without a sublabel, two with one', () => {
    const one = pillBox(anchor, 'EC2');
    const two = pillBox(anchor, 'EC2', '10.0.1.10');
    assert.equal(one.subY, undefined);
    assert.ok(two.subY !== undefined && two.subY > two.labelY);
    assert.ok(two.height > one.height);
  });

  it('treats an empty sublabel as none', () => {
    assert.deepEqual(pillBox(anchor, 'EC2', ''), pillBox(anchor, 'EC2'));
  });

  it('keeps both text lines inside the box', () => {
    const b = pillBox(anchor, 'EC2', '10.0.1.10');
    assert.ok(b.labelY - PILL.labelSize / 2 >= b.y);
    assert.ok(b.subY! + PILL.subSize / 2 <= b.y + b.height);
  });
});

describe('pillCorners', () => {
  it('returns the top-left and bottom-right corners', () => {
    const b = pillBox({ x: 0, y: 0 }, 'EC2');
    assert.deepEqual(pillCorners(b), [
      { x: b.x, y: b.y },
      { x: b.x + b.width, y: b.y + b.height },
    ]);
  });
});
