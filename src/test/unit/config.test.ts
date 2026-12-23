import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_COLORS,
  parseIgnorePattern,
  parseIgnorePatterns,
  resolveColors,
  shouldDecorateLanguage,
  shouldSkipErrorsForLanguage,
} from '../../config';

describe('config helpers', () => {
  it('parses ignore patterns and always ensures global flag', () => {
    assert.equal(parseIgnorePattern('/[ \\t]+[/]{2}/g').flags, 'g');
    const ci = parseIgnorePattern('/foo/i');
    assert.equal(ci.source, 'foo');
    assert.equal(ci.global, true);
    assert.equal(ci.ignoreCase, true);
    const bare = parseIgnorePattern('bar');
    assert.equal(bare.source, 'bar');
    assert.equal(bare.global, true);
  });

  it('skips invalid regexes without throwing', () => {
    const parsed = parseIgnorePatterns(['/valid/g', '/[unclosed/', 42, '', 'alsoValid']);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].source, 'valid');
    assert.equal(parsed[1].source, 'alsoValid');
  });

  it('resolves theme-aware defaults when configured colors are empty', () => {
    const darkLight = resolveColors([], 'light', 'dark');
    assert.equal(darkLight.usesDefaultColors, true);
    assert.deepEqual(darkLight.colors, DEFAULT_COLORS.light.dark);

    const lightTheme = resolveColors(undefined, 'light', 'light');
    assert.equal(lightTheme.usesDefaultColors, true);
    assert.deepEqual(lightTheme.colors, DEFAULT_COLORS.light.light);
    assert.notDeepEqual(lightTheme.colors, darkLight.colors);

    const custom = resolveColors(['#ff0000', '#00ff00'], 'light', 'light');
    assert.equal(custom.usesDefaultColors, false);
    assert.deepEqual(custom.colors, ['#ff0000', '#00ff00']);
  });

  it('evaluates included/excluded and ignore-error languages', () => {
    assert.equal(shouldDecorateLanguage('typescript', [], ['plaintext']), true);
    assert.equal(shouldDecorateLanguage('plaintext', [], ['plaintext']), false);
    assert.equal(shouldDecorateLanguage('python', ['python', 'yaml'], []), true);
    assert.equal(shouldDecorateLanguage('typescript', ['python', 'yaml'], []), false);
    assert.equal(shouldSkipErrorsForLanguage('markdown', ['markdown']), true);
    assert.equal(shouldSkipErrorsForLanguage('typescript', ['*']), true);
    assert.equal(shouldSkipErrorsForLanguage('typescript', ['markdown']), false);
  });
});
