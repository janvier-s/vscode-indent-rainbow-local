import assert from 'node:assert/strict';
import {
  fillEmptyLineColumns,
  leadingIndentColumns
} from '../src/fill.ts';

assert.equal(leadingIndentColumns('  \tvalue', 4), 4);
assert.equal(leadingIndentColumns('    \tvalue', 4), 8);
assert.equal(leadingIndentColumns('value', 4), 0);
assert.deepEqual(fillEmptyLineColumns(12, 8, 'common', 4), [0, 4]);
assert.deepEqual(fillEmptyLineColumns(12, 8, 'previous', 4), [0, 4, 8]);
assert.deepEqual(fillEmptyLineColumns(12, 8, 'next', 4), [0, 4]);
assert.deepEqual(fillEmptyLineColumns(undefined, 8, 'previous', 4), [0, 4]);
assert.deepEqual(fillEmptyLineColumns(8, undefined, 'next', 4), [0, 4]);
assert.deepEqual(fillEmptyLineColumns(undefined, undefined, 'common', 4), []);
assert.deepEqual(fillEmptyLineColumns(15, 15, 'common', 4), [0, 4, 8]);
console.log('fill tests passed');
