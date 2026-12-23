import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { analyzeDocument, AnalyzeOptions, LineReader } from '../../analyzer';
import { parseIgnorePattern } from '../../config';

function makeReader(lines: string[]): LineReader {
  return {
    lineCount: lines.length,
    lineText: (i) => lines[i],
    getFullText: () => lines.join('\n'),
  };
}

function baseOptions(overrides: Partial<AnalyzeOptions> = {}): AnalyzeOptions {
  return {
    tabSize: 4,
    colorCount: 4,
    indicatorStyle: 'light',
    colorOnWhiteSpaceOnly: false,
    skipAllErrors: false,
    hasErrorColor: true,
    hasTabmixColor: true,
    ignoreLinePatterns: [
      parseIgnorePattern('/[ \t]* [*]/g'),
      parseIgnorePattern('/[ \t]+[/]{2}/g'),
    ],
    fillEmptyLines: true,
    fillEmptyLinesMode: 'common',
    useWholeLineForCode: true,
    ...overrides,
  };
}

describe('analyzeDocument', () => {
  it('fills truly empty lines and whitespace-only lines using surrounding indent', () => {
    const lines = [
      'function f() {',
      '    if (a) {',
      '        first();',
      '',
      '  ', // whitespace-only line inside 8-space block: must NOT trigger error
      '        second();',
      '    }',
      '}',
    ];
    const res = analyzeDocument(makeReader(lines), baseOptions());
    assert.deepEqual(res.wholeLineDepths.get(1), [1, 6]);
    assert.deepEqual(res.wholeLineDepths.get(2), [2, 5, 3, 4]);
    assert.equal(res.errorSpans.length, 0);
    assert.equal(res.tabmixSpans.length, 0);
  });

  it('respects common, previous, and next empty-line fill modes', () => {
    const lines = [
      '        deep();',
      '',
      '    shallow();',
    ];
    const common = analyzeDocument(makeReader(lines), baseOptions({ fillEmptyLinesMode: 'common' }));
    assert.deepEqual(common.wholeLineDepths.get(1), [2, 1]);

    const prev = analyzeDocument(makeReader(lines), baseOptions({ fillEmptyLinesMode: 'previous' }));
    assert.deepEqual(prev.wholeLineDepths.get(2), [0, 1]);

    const next = analyzeDocument(makeReader(lines), baseOptions({ fillEmptyLinesMode: 'next' }));
    assert.deepEqual(next.wholeLineDepths.get(1), [2, 1]);
  });

  it('falls back to own whitespace on blank-only files', () => {
    const res = analyzeDocument(makeReader(['', '        ']), baseOptions());
    assert.deepEqual(res.wholeLineDepths.get(2), [1]);
    assert.equal(res.errorSpans.length, 0);
  });

  it('marks light-mode misaligned indent as whole-line valid prefix + error tail (or range spans when disabled)', () => {
    const lines = ['      misaligned();']; // 6 spaces with tabSize 4
    const whole = analyzeDocument(makeReader(lines), baseOptions());
    assert.deepEqual(whole.wholeLineErrorDepths.get(1), [0]);
    assert.equal(whole.errorSpans.length, 0);

    const range = analyzeDocument(makeReader(lines), baseOptions({ useWholeLineForCode: false }));
    assert.equal(range.wholeLineErrorDepths.size, 0);
    assert.deepEqual(range.indentSpans[0], [{ line: 0, startChar: 0, endChar: 4 }]);
    assert.deepEqual(range.errorSpans, [{ line: 0, startChar: 4, endChar: 6 }]);
  });

  it('marks classic-mode misaligned indent across full whitespace', () => {
    const lines = ['      misaligned();'];
    const res = analyzeDocument(
      makeReader(lines),
      baseOptions({ indicatorStyle: 'classic', fillEmptyLines: false })
    );
    assert.equal(res.wholeLineDepths.size, 0);
    assert.deepEqual(res.errorSpans, [{ line: 0, startChar: 0, endChar: 6 }]);
  });

  it('handles mixed spaces and tabs with true tab-stop math', () => {
    // "  \t" with tabSize 4 reaches visual column 4 (tabmix, NOT length error!)
    const res1 = analyzeDocument(makeReader(['  \tcode();']), baseOptions());
    assert.deepEqual(res1.tabmixSpans, [{ line: 0, startChar: 0, endChar: 3 }]);
    assert.equal(res1.errorSpans.length, 0);

    // "\t  " with tabSize 4 reaches visual column 6 (tabmix on stop 0, error on stop 1 in light mode)
    const res2 = analyzeDocument(makeReader(['\t  code();']), baseOptions());
    assert.deepEqual(res2.tabmixSpans, [{ line: 0, startChar: 0, endChar: 1 }]);
    assert.deepEqual(res2.errorSpans, [{ line: 0, startChar: 1, endChar: 3 }]);
  });

  it('ignores errors on JSDoc and // comments and supports multiline ignore patterns', () => {
    const lines = [
      '    /**',
      '     * JSDoc line',
      '     */',
      '     // comment',
      '     realError();',
    ];
    const res = analyzeDocument(makeReader(lines), baseOptions());
    assert.deepEqual(res.wholeLineErrorDepths.get(1), [4]);
    assert.equal(res.errorSpans.length, 0);

    // Multiline regex matching a multi-line block
    const multi = analyzeDocument(
      makeReader(['  /*', '   inside', '  */', '   outside']),
      baseOptions({ ignoreLinePatterns: [parseIgnorePattern('/\\/\\*[\\s\\S]*?\\*\\//g')] })
    );
    assert.deepEqual(multi.wholeLineErrorDepths.get(0), [3]);
    assert.equal(multi.errorSpans.length, 0);
  });

  it('uses range spans for code lines when useWholeLineForCode is false while still filling empty lines', () => {
    const lines = [
      '        a();',
      '',
      '        b();',
    ];
    const res = analyzeDocument(makeReader(lines), baseOptions({ useWholeLineForCode: false }));
    // Empty line 1 still uses wholeLineDepths so it never clamps to column 0.
    assert.deepEqual(res.wholeLineDepths.get(2), [1]);
    // Code lines 0 and 2 use range spans.
    assert.deepEqual(res.indentSpans[0], [
      { line: 0, startChar: 0, endChar: 4 },
      { line: 2, startChar: 0, endChar: 4 },
    ]);
    assert.deepEqual(res.indentSpans[1], [
      { line: 0, startChar: 4, endChar: 8 },
      { line: 2, startChar: 4, endChar: 8 },
    ]);
  });

  it('respects colorOnWhiteSpaceOnly in classic mode when errors are skipped', () => {
    const lines = ['     * doc']; // 5 spaces
    const extended = analyzeDocument(
      makeReader(lines),
      baseOptions({ indicatorStyle: 'classic', colorOnWhiteSpaceOnly: false })
    );
    assert.deepEqual(extended.indentSpans[1], [{ line: 0, startChar: 4, endChar: 8 }]);

    const wsOnly = analyzeDocument(
      makeReader(lines),
      baseOptions({ indicatorStyle: 'classic', colorOnWhiteSpaceOnly: true })
    );
    assert.deepEqual(wsOnly.indentSpans[1], [{ line: 0, startChar: 4, endChar: 5 }]);
  });
});
