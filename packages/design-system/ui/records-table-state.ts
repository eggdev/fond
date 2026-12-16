import type {
  RecordRow,
  RecordsTableLabels,
  RecordStrength,
} from '@repo/design-system/ui/records-table-options';

export const recordStrengths: ReadonlyArray<RecordStrength> = [
  'strong',
  'weak',
  'veryweak',
  'none',
];

const rank: globalThis.Record<RecordStrength, number> = {
  none: 0,
  veryweak: 1,
  weak: 2,
  strong: 3,
};

/** The rows that match the search (name, tags, last contact and strength) and the strength filter, by name. */
export function filterRecords(
  rows: ReadonlyArray<RecordRow>,
  query: string,
  filter: RecordStrength | 'all',
  labels: RecordsTableLabels,
) {
  const needle = query.trim().toLocaleLowerCase();
  return rows
    .filter(
      (row) =>
        (filter === 'all' || row.strength === filter) &&
        (!needle ||
          `${row.name} ${row.tags.join(' ')} ${row.last} ${labels[row.strength]}`
            .toLocaleLowerCase()
            .includes(needle)),
    )
    .toSorted(
      (a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }) ||
        rank[b.strength] - rank[a.strength],
    );
}
