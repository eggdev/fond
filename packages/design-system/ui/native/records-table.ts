import { Pressable } from '@effect/ui-native/kit';
import { fillLabel } from '@repo/design-system/ui/labels';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { searchInput } from '@repo/design-system/ui/native/search-input';
import { recordsTable as recordsTableStyles } from '@repo/design-system/ui/native/styles/records-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiRecordsTableOptions from '@repo/design-system/ui/records-table-options';
import type { RecordsTableOptions } from '@repo/design-system/ui/records-table-options';
import * as RecordsTableState from '@repo/design-system/ui/records-table-state';

const text = (style: { readonly view: object; readonly text: object }) => ({
  ...style.view,
  ...style.text,
});

/**
 * A CRM-style grid of companies: a search box, strength chips, a bulk action,
 * a header row and selectable rows that scroll sideways, and a count. The
 * caller owns the records, the search, the filter and the selection.
 */
export const recordsTable = <M>(h: ThemedH<M>, options: RecordsTableOptions<M>) => {
  const s = recordsTableStyles(h.reads.theme);
  const labels = UiRecordsTableOptions.recordsTableWords(options);
  const selected = options.selected ?? [];
  const filter = options.filter ?? 'all';
  const columns = [
    labels.company,
    labels.categories,
    labels.lastInteraction,
    labels.strength,
    labels.links,
  ];
  if (options.status === 'error') {
    return h.view.style(s.root.view).children(
      DataState.dataError(h, {
        message: options.errorMessage ?? labels.error,
        retryLabel: labels.retry,
        onRetry: options.onRetry?.(),
      }),
    );
  }
  const loading = options.status === 'loading';
  const rows = loading
    ? []
    : RecordsTableState.filterRecords(options.records, options.search ?? '', filter, labels);
  const chip = (value: (typeof RecordsTableState.recordStrengths)[number] | 'all') => {
    const on = value === filter;
    const name = value === 'all' ? labels.allStrengths : labels[value];
    const onPress = options.onFilter?.(value);
    return (onPress === undefined ? h.view : Pressable(h, { onPress, props: { hitSlop: 6 } }))
      .key(value)
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', name)
      .prop('accessibilityState', { selected: on })
      .style({ ...s.action.view, ...(on ? s.selected.view : {}) })
      .children(h.text.style(s.action.text).children(name));
  };
  return h.view.style(s.root.view).children(
    h.view.style(s.toolbar.view).children(
      searchInput(h, {
        value: options.search ?? '',
        attrs: { 'aria-label': labels.search, placeholder: labels.search },
        ...(options.onSearch === undefined
          ? {}
          : { onInput: options.onSearch, onClear: () => options.onSearch?.('') }),
      }),
      h.view
        .prop('accessibilityLabel', labels.filterBy)
        .style(s.tags.view)
        .children((['all', ...RecordsTableState.recordStrengths] as const).map(chip)),
      options.onBulkAction !== undefined &&
        (selected.length === 0 ? h.view : Pressable(h, { onPress: options.onBulkAction() }))
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityState', { disabled: selected.length === 0 })
          .style(s.action.view)
          .children(
            h.text
              .style(s.action.text)
              .children(fillLabel(labels.actions, { count: selected.length })),
          ),
    ),
    h.scroll.horizontal().children(
      h.view
        .prop('accessibilityLabel', options.label)
        .prop('accessibilityState', { busy: loading })
        .style(s.table.view)
        .children(
          h.view.style({ flexDirection: 'row' }).children(
            columns.map((label) =>
              h.text
                .key(label)
                .style({ ...text(s.head), flex: 1 })
                .children(label),
            ),
          ),
          ...(loading
            ? globalThis.Array.from({ length: 4 }, (_, index) =>
                h.view
                  .key(`skeleton-${index}`)
                  .style(s.cell.view)
                  .children(
                    h.view
                      .prop('accessibilityLabel', index === 0 ? labels.loading : undefined)
                      .style(s.skeleton.view),
                  ),
              )
            : []),
          !loading &&
            rows.length === 0 &&
            h.text
              .style({ ...text(s.cell), ...s.muted.text, ...s.center.text })
              .children(labels.empty),
          ...rows.map((row) => {
            const isSelected = selected.includes(row.id);
            const onPress = options.onSelect?.(row.id, !isSelected);
            const cell = (value: string, muted = true) =>
              h.text
                .style({ ...text(s.cell), ...(muted ? s.muted.text : s.name.text), flex: 1 })
                .children(value);
            return (onPress === undefined ? h.view : Pressable(h, { onPress }))
              .key(row.id)
              .prop('accessible', onPress !== undefined)
              .prop('accessibilityRole', onPress === undefined ? undefined : 'checkbox')
              .prop('accessibilityLabel', fillLabel(labels.selectRow, { name: row.name }))
              .prop('accessibilityState', { checked: isSelected })
              .style({
                flexDirection: 'row',
                ...s.row.view,
                ...(isSelected ? s.selected.view : {}),
              })
              .children(
                cell(row.name, false),
                cell(row.tags.join(', ')),
                cell(row.last),
                cell(labels[row.strength]),
                cell(row.website ?? labels.noLink),
              );
          }),
          // While loading the line keeps its place, so the table does not grow when rows arrive.
          h.text.style({ ...text(s.cell), ...s.muted.text }).children(
            loading
              ? ''
              : fillLabel(rows.length === 1 ? labels.countOne : labels.count, {
                  count: rows.length,
                }),
          ),
        ),
    ),
  );
};
