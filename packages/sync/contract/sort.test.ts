import { expect, test } from 'bun:test';

import { sorted } from '@repo/sync/contract/sort';

test('Effect sorting preserves code-unit order, comparator signs and input identity', () => {
  const values = ['a', 'B', 'A'];
  expect(sorted(values)).toEqual(['A', 'B', 'a']);
  expect(values).toEqual(['a', 'B', 'A']);
  const rows = [{ rank: 30 }, { rank: 2 }];
  const result = sorted(rows, (left, right) => left.rank - right.rank);
  expect(result).toEqual([{ rank: 2 }, { rank: 30 }]);
  expect(result[0]).toBe(rows[1]);
});
