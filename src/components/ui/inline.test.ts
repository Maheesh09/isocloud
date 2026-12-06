import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseInline, plainText } from './inline.ts';

describe('parseInline', () => {
  it('returns plain text unchanged', () => {
    assert.deepEqual(parseInline('Just text.'), [{ kind: 'text', text: 'Just text.' }]);
  });

  it('parses bold and code', () => {
    assert.deepEqual(parseInline('A **VPC** uses `10.0.0.0/16`.'), [
      { kind: 'text', text: 'A ' },
      { kind: 'bold', text: 'VPC' },
      { kind: 'text', text: ' uses ' },
      { kind: 'code', text: '10.0.0.0/16' },
      { kind: 'text', text: '.' },
    ]);
  });

  it('keeps unmatched markers literal', () => {
    assert.deepEqual(parseInline('2 ** 3 and a `tick'), [{ kind: 'text', text: '2 ** 3 and a `tick' }]);
  });

  it('does not nest: code inside bold stays as text', () => {
    assert.deepEqual(parseInline('**see `x`**'), [{ kind: 'bold', text: 'see `x`' }]);
  });

  it('never interprets HTML', () => {
    assert.deepEqual(parseInline('<b>hi</b>'), [{ kind: 'text', text: '<b>hi</b>' }]);
  });

  it('handles an empty string', () => {
    assert.deepEqual(parseInline(''), []);
  });
});

describe('plainText', () => {
  it('strips the markers', () => {
    assert.equal(plainText('A **VPC** uses `10.0.0.0/16`.'), 'A VPC uses 10.0.0.0/16.');
  });
});
