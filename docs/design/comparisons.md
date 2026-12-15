# Comparisons and diffs

Source of truth: [comparison-table-options.ts](../../packages/design-system/ui/comparison-table-options.ts), [diff-table-options.ts](../../packages/design-system/ui/diff-table-options.ts) and [file-diff-options.ts](../../packages/design-system/ui/file-diff-options.ts).

## Choose the view

```text
Which plans or tiers include which features?
 └── ComparisonTable
Proposed edits to rows of a table, such as an agent's cleanup?
 └── DiffTable
Changed lines of one file?
 └── FileDiff
```

Each one draws data the caller already holds. Show a `skeleton` while the data loads and an `alert` when it fails, never an empty table.

## ComparisonTable

A real table: a header of `tiers`, then one row per feature with a mark per tier. `label` names it, such as "Plan features".
Each mark is spoken as Included or Not included, so a check is not told by its color alone. `labels` changes those words and the feature header.

```ts
// Correct: from apps/web/src/gallery-records-comparison.ts
comparisonTable(h, {
  label: 'Plan features',
  tiers: ['Personal', 'Enterprise'],
  features: [{ label: 'Team-wide usage', values: [false, true] }],
});
```

## DiffTable

`title`, `columns` (`{ id, label }`) and `rows`, each `{ id, cells, change }` with `change` `added`, `removed` or `unchanged`.
An added row is green with a plus, and a removed row is struck in red. Both are read with Added or Removed first.
`defaultChangedOnly` starts with only the changed rows, and `onRowSelect` reports the selected row.

## FileDiff

`file` (its path) and `rows`, each `{ old, cur, type, text }` with `type` `ctx`, `del` or `add`.
It shows a unified or a split view, `defaultMode` picks the first, and `onLineSelect` reports a selected line.

```ts
// Correct: from apps/web/src/gallery-diffs.ts
fileDiff(h, { file: 'src/auth.ts', rows: fileRows });
```
