import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  fillEmptyLineColumns,
  fillEmptyLineDepth,
  isWhitespaceOnly,
  leadingIndentColumns,
} from '../../fill';

describe('fill utilities', () => {
  it('advances tabs to the next tab stop in leadingIndentColumns', () => {
    assert.equal(leadingIndentColumns('value', 4), 0);
    assert.equal(leadingIndentColumns('    value', 4), 4);
    assert.equal(leadingIndentColumns('\tvalue', 4), 4);
    assert.equal(leadingIndentColumns('\t\tvalue', 4), 8);
    assert.equal(leadingIndentColumns('  \tvalue', 4), 4);
    assert.equal(leadingIndentColumns('    \tvalue', 4), 8);
    assert.equal(leadingIndentColumns(' \tvalue', 2), 2);
  });

  it('detects whitespace-only lines', () => {
    assert.equal(isWhitespaceOnly(''), true);
    assert.equal(isWhitespaceOnly('   '), true);
    assert.equal(isWhitespaceOnly('\t  \t'), true);
    assert.equal(isWhitespaceOnly('  x'), false);
    assert.equal(isWhitespaceOnly('x'), false);
  });

  it('computes empty-line depths and columns across modes', () => {
    assert.equal(fillEmptyLineDepth(12, 8, 'common', 4), 2);
    assert.deepEqual(fillEmptyLineColumns(12, 8, 'common', 4), [0, 4]);
    assert.deepEqual(fillEmptyLineColumns(12, 8, 'previous', 4), [0, 4, 8]);
    assert.deepEqual(fillEmptyLineColumns(12, 8, 'next', 4), [0, 4]);
    assert.deepEqual(fillEmptyLineColumns(undefined, 8, 'previous', 4), [0, 4]);
    assert.deepEqual(fillEmptyLineColumns(8, undefined, 'next', 4), [0, 4]);
    assert.deepEqual(fillEmptyLineColumns(undefined, undefined, 'common', 4), []);
    assert.deepEqual(fillEmptyLineColumns(15, 15, 'common', 4), [0, 4, 8]);
    assert.deepEqual(fillEmptyLineColumns(3, 3, 'common', 4), []);
  });
});
