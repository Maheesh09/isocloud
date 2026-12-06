import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PREF, THEME_COLOR, parsePref, resolveTheme } from './theme.ts';

describe('parsePref', () => {
  it('accepts the three preferences', () => {
    assert.equal(parsePref('light'), 'light');
    assert.equal(parsePref('dark'), 'dark');
    assert.equal(parsePref('system'), 'system');
  });
  it('falls back to dark for anything else', () => {
    assert.equal(DEFAULT_PREF, 'dark');
    for (const bad of [null, undefined, '', 'DARK', 'blue', 1]) assert.equal(parsePref(bad), 'dark');
  });
});

describe('resolveTheme', () => {
  it('uses an explicit choice regardless of the system', () => {
    assert.equal(resolveTheme('light', false), 'light');
    assert.equal(resolveTheme('dark', true), 'dark');
  });
  it('follows the system for "system"', () => {
    assert.equal(resolveTheme('system', true), 'light');
    assert.equal(resolveTheme('system', false), 'dark');
  });
});

describe('THEME_COLOR', () => {
  it('matches the --paper token of each theme', async () => {
    const { readFile } = await import('node:fs/promises');
    const css = await readFile(new URL('../styles/tokens.css', import.meta.url), 'utf8');
    const dark = css.slice(css.indexOf('DARK —'), css.indexOf('LIGHT —'));
    const light = css.slice(css.indexOf('LIGHT —'));
    const paper = (block: string) => block.match(/--paper:\s*(#[0-9a-f]{6})/i)?.[1];
    assert.equal(paper(dark), THEME_COLOR.dark);
    assert.equal(paper(light), THEME_COLOR.light);
  });
});
