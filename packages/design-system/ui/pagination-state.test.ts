import { expect, test } from 'bun:test';

import * as PaginationState from '@repo/design-system/ui/pagination-state';

test('paginationRange shows every page when they fit, and gaps around the current page otherwise', () => {
  expect(PaginationState.paginationRange(5, 3)).toEqual([1, 2, 3, 4, 5]);
  expect(PaginationState.paginationRange(24, 1)).toEqual([1, 2, 3, 4, 5, 'gap-end', 24]);
  expect(PaginationState.paginationRange(24, 12)).toEqual([
    1,
    'gap-start',
    11,
    12,
    13,
    'gap-end',
    24,
  ]);
  expect(PaginationState.paginationRange(24, 24)).toEqual([1, 'gap-start', 20, 21, 22, 23, 24]);
  // A gap never stands for one page where the page itself would fit.
  expect(PaginationState.paginationRange(24, 4)).toEqual([1, 2, 3, 4, 5, 'gap-end', 24]);
  expect(PaginationState.paginationRange(24, 5)).toEqual([1, 'gap-start', 4, 5, 6, 'gap-end', 24]);
  expect(PaginationState.paginationRange(24, 21)).toEqual([1, 'gap-start', 20, 21, 22, 23, 24]);
  expect(PaginationState.paginationRange(24, 20)).toEqual([
    1,
    'gap-start',
    19,
    20,
    21,
    'gap-end',
    24,
  ]);
  expect(PaginationState.paginationRange(24, 12, 2, 2)).toEqual([
    1,
    2,
    'gap-start',
    10,
    11,
    12,
    13,
    14,
    'gap-end',
    23,
    24,
  ]);
});

test('the range keeps one length as the page moves, and a bad page or count is clamped', () => {
  const lengths = new Set(
    globalThis.Array.from(
      { length: 24 },
      (_, i) => PaginationState.paginationRange(24, i + 1).length,
    ),
  );
  expect([...lengths]).toEqual([7]);
  expect(PaginationState.paginationRange(0, 3)).toEqual([1]);
  expect(PaginationState.clampPage(40, 24)).toBe(24);
  expect(PaginationState.clampPage(-2, 24)).toBe(1);
  expect(PaginationState.clampPage(2.7, 24)).toBe(2);
});
