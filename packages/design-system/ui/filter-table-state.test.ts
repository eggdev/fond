import { expect, test } from 'bun:test';

import { filterTableLabels } from '@repo/design-system/ui/filter-table-options';
import * as FilterTableState from '@repo/design-system/ui/filter-table-state';

const props = (rows: ReadonlyArray<{ id: string; status: string }>) =>
  FilterTableState.filterTableBindings({
    label: 'Tasks',
    columns: [{ id: 'title', label: 'Title' }],
    rows: rows.map((r) => ({ ...r, cells: { title: r.id } })),
    statuses: [
      { id: 'open', label: 'Open' },
      { id: 'done', label: 'Done' },
    ],
  }).props;

test('an empty body says why: no rows yet, none with the status, or none for the search', () => {
  expect(FilterTableState.filterTableEmptyText(props([]), filterTableLabels, '')).toBe(
    'Nothing here yet',
  );
  expect(
    FilterTableState.filterTableEmptyText(
      props([{ id: 'a', status: 'open' }]),
      filterTableLabels,
      '',
    ),
  ).toBe('Nothing with this status');
  expect(
    FilterTableState.filterTableEmptyText(
      props([{ id: 'a', status: 'open' }]),
      filterTableLabels,
      'zz',
    ),
  ).toBe('Nothing matches “zz”');
});
