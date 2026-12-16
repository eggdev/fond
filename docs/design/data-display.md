# Lists, tables, badges and data

See [list.ts](../../packages/design-system/ui/web/list.ts), [item-options.ts](../../packages/design-system/ui/item-options.ts), [swipe-row-options.ts](../../packages/design-system/ui/swipe-row-options.ts), [data-table-options.ts](../../packages/design-system/ui/data-table-options.ts), [table.ts](../../packages/design-system/ui/web/table.ts) and [options.ts](../../packages/design-system/ui/options.ts).

## Choose the collection

- For a working list with search, actions and a detail sheet, start from
  the [workspace](./workspace.md). Its `row` keeps direct changes independent
  of the reading target.

- For one destination per row use `itemList` with `item`. Pass an
  anchor with `href` for a route. Let titles wrap if they carry the content.
- For inline editing use a named `list` with `listItem`. For aligned
  comparisons use a [table](./tables.md). Keep related values on shared
  baselines. Use `tabular-nums` on changing numbers and align amounts to the end.
- For chronological events use `timeline`. For transitions between
  stages see [boards](./boards.md). A lone number usually belongs
  beside the thing it measures. Reserve `statCard` for a self-contained
  summary with context for the change.

## Interactive rows

Use the [shared row behavior](./interaction-defaults.md#from-a-row-to-a-decision).
Keep the title, selection and editable properties independent. Show
keyboard focus separately from selection and hover. Anchor the reading
position when edits move a filtered row.

`swipeRow` provides dual-threshold actions on native. Preserve tap access
to each action. Its web adapter passes the child through, so keep click
and keyboard controls available.

## Status and counts

Use `badge` for read-only metadata. Use default size for legibility,
reserve accent for the primary action, and give status a textual label.
Show counts as captions. Editable properties need a named control.
A tag can be removed or selected.

## Pagination and more rows

Virtualize lists that can exceed 50 rows. Use the shared wrapper where
available. Keep the current sort, filters and anchor when returning.
Use the table's paging for tabular data and pagination links for
addressable pages.

## Charts

Choose a chart for a visible relationship. Name the series, units and
period. Keep [series colors](./tokens.md#status-and-data-colors) stable
when ranks change. Offer a summary and accessible rows. Preserve chart
space while loading and distinguish an empty period from a failed read.
