import { describe, expect, it } from 'vitest';
import { stepQty } from './quantity';

describe('stepQty', () => {
  it.each([
    ['', 1, '2'],
    ['2', 1, '3'],
    ['3', -1, '2'],
    ['2', -1, ''],
    ['', -1, null],
    ['1', -1, null],
    ['0', -1, null],
    ['999', 1, null],
    ['500 g', 1, null],
    ['1,5 l', -1, null],
  ] as const)('"%s" %i → %j', (qty, by, expected) => expect(stepQty(qty, by)).toBe(expected));
});
