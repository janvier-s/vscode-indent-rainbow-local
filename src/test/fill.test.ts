import * as assert from 'assert';
import {
  fillEmptyLineColumns,
  FillEmptyLinesMode,
  leadingIndentColumns
} from '../fill';

suite('fill empty lines', () => {
  test('counts spaces and tabs as indentation columns using tab stops', () => {
    assert.strictEqual(leadingIndentColumns('  \tvalue', 4), 4);
    assert.strictEqual(leadingIndentColumns('    \tvalue', 4), 8);
    assert.strictEqual(leadingIndentColumns('value', 4), 0);
  });

  test('common mode uses the smaller surrounding indentation', () => {
    assert.deepStrictEqual(fillEmptyLineColumns(12, 8, 'common', 4), [0, 4]);
  });

  test('previous and next modes follow their side', () => {
    assert.deepStrictEqual(fillEmptyLineColumns(12, 8, 'previous', 4), [0, 4, 8]);
    assert.deepStrictEqual(fillEmptyLineColumns(12, 8, 'next', 4), [0, 4]);
  });

  test('missing side falls back to the available side', () => {
    assert.deepStrictEqual(fillEmptyLineColumns(undefined, 8, 'previous', 4), [0, 4]);
    assert.deepStrictEqual(fillEmptyLineColumns(8, undefined, 'next', 4), [0, 4]);
    assert.deepStrictEqual(fillEmptyLineColumns(undefined, undefined, 'common', 4), []);
  });

  test('partial indentation only draws complete tab stops', () => {
    assert.deepStrictEqual(fillEmptyLineColumns(15, 15, 'common' as FillEmptyLinesMode, 4), [0, 4, 8]);
  });
});
