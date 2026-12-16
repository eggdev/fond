import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { dataTableLabels } from '@repo/design-system/ui/data-table-options';
import type { DataTableCell, DataTableOptions } from '@repo/design-system/ui/data-table-options';
import * as DataTableState from '@repo/design-system/ui/data-table-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { icon } from '@repo/design-system/ui/native/icon';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { dataTable as dataTableStyles } from '@repo/design-system/ui/native/styles/data-table';
import { specialty } from '@repo/design-system/ui/native/styles/specialty-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Search, X } from 'lucide';

const TableState = Native.component(DataTableState.dataTableSpec).make({
  ...DataTableState.dataTableState,
  parts: (p, model) => ({
    model,
    sort: p.part('view', (view, key: string) =>
      Pressable({ view }, { onPress: DataTableState.DataTableMessage.SortedBy({ key }) }),
    ),
    search: p.part('input', (input) =>
      input.on('input', ({ value }) => DataTableState.DataTableMessage.Searched({ query: value })),
    ),
    clearSearch: p.part('view', (view) =>
      Pressable(
        { view },
        { onPress: DataTableState.DataTableMessage.Searched({ query: '' }), props: { hitSlop: 8 } },
      ),
    ),
    select: p.part('view', (view, key: string) =>
      Pressable({ view }, { onPress: DataTableState.DataTableMessage.Selected({ key }) }),
    ),
    goToPage: p.part('view', (view, page: number, disabled: boolean) =>
      Pressable(
        { view },
        {
          onPress: disabled ? undefined : DataTableState.DataTableMessage.ChangedPage({ page }),
          props: { disabled },
        },
      ),
    ),
  }),
});

export function dataTable<M, T extends globalThis.Record<string, DataTableCell>>(
  h: ThemedH<M>,
  options: DataTableOptions<M, T, Native.NoTextInput<M, never>>,
) {
  const labels = { ...dataTableLabels, ...options.labels };
  if (options.status === 'error') {
    return h.view.children(
      DataState.dataError(h, {
        message: options.errorMessage ?? labels.error,
        retryLabel: labels.retry,
        onRetry: options.onRetry?.(),
      }),
    );
  }
  const loading = options.status === 'loading';
  return TableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    onEmit: {
      SortChanged: ({ key, direction }) => options.onSortChange?.({ key, direction }),
      SearchChanged: ({ query }) => options.onSearchChange?.(query),
      SelectionChanged: ({ keys }) => options.onSelectionChange?.(keys),
      PageChanged: ({ page }) => options.onPageChange?.(page),
    },
    view: (table) => {
      const { theme } = h.reads;
      const s = dataTableStyles(theme);
      const searchStyle = specialty(theme);
      const { model } = table;
      const { query, shown, page, pages, rangeStart, rangeEnd, total } =
        DataTableState.dataTableRows(
          options.data,
          options.columns,
          model,
          options.pageSize ?? Math.max(1, options.data.length),
        );
      const paged = options.pageSize !== undefined;
      const showSearch = options.searchable === true;
      const showToolbar = showSearch || options.selectable === true;
      const showClear = model.query.length > 0;
      const prevDisabled = page === 0;
      const nextDisabled = page >= pages - 1;
      return h.view.style(s.root.view).children(
        showToolbar &&
          h.view.style(s.toolbar.view).children(
            showSearch &&
              h.view.style({ ...searchStyle.relative.view, ...s.search.view }).children(
                table
                  .search(h.input)
                  .prop('accessibilityLabel', labels.search)
                  .prop('placeholder', labels.searchPlaceholder)
                  .prop('placeholderTextColor', searchStyle.input.placeholderTextColor)
                  .prop('returnKeyType', 'search')
                  .style({
                    ...searchStyle.input.view,
                    ...searchStyle.input.text,
                    ...searchStyle.search.view,
                    ...(showClear ? searchStyle.suffix.view : {}),
                  })
                  .value(model.query),
                h.view
                  .prop('pointerEvents', 'none')
                  .prop('accessibilityElementsHidden', true)
                  .style({ ...searchStyle.adorn.view, ...searchStyle.left.view })
                  .children(icon(h, { icon: Search, size: 16, color: theme.fgMuted })),
                showClear &&
                  table
                    .clearSearch(h.view)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', labels.clearSearch)
                    .style({ ...searchStyle.adorn.view, ...searchStyle.right.view })
                    .children(icon(h, { icon: X, size: 16, color: theme.fgMuted })),
              ),
            options.selectable &&
              h.text
                .style(s.selection.text)
                .children(fillLabel(labels.selected, { count: model.selected.length })),
          ),
        h.view
          .prop('accessible', true)
          .prop('role', 'table')
          .prop('accessibilityLabel', options.label)
          .prop('accessibilityState', { busy: loading })
          .children(
            h.view
              .prop('role', 'row')
              .style({
                flexDirection: 'row',
                ...s.headRow.view,
                backgroundColor: theme.press,
                borderBottomColor: theme.line,
              })
              .children(
                options.selectable &&
                  h.view
                    .style(s.checkboxCell.view)
                    .children(h.text.style(s.head.text).children(labels.select)),
                ...options.columns.map((column) => {
                  const active = model.sortKey === column.key;
                  return column.sortable
                    ? table
                        .sort(h.view, column.key)
                        .key(column.key)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'button')
                        .prop('accessibilityLabel', column.header)
                        .style({
                          ...s.head.view,
                          ...s.sort.view,
                          flex: 1,
                          ...(column.align === 'end' ? { justifyContent: 'flex-end' } : {}),
                        })
                        .children(
                          h.text.style(s.head.text).children(column.header),
                          icon(h, {
                            icon: DataTableState.dataTableSortIcon(active, model.sortDir),
                            size: 14,
                            color: theme.fgMuted,
                          }),
                        )
                    : h.view
                        .key(column.key)
                        .style({ ...s.head.view, flex: 1, justifyContent: 'center' })
                        .children(
                          h.text
                            .prop('role', 'columnheader')
                            .style({
                              ...s.head.text,
                              ...(column.align === 'end' ? { textAlign: 'right' } : {}),
                            })
                            .children(column.header),
                        );
                }),
              ),
            ...(loading
              ? globalThis.Array.from({ length: options.pageSize ?? 5 }, (_, index) =>
                  h.view
                    .key(`skeleton-${index}`)
                    .style({ ...s.row.view, ...s.cell.view })
                    .children(h.view.style(s.skeletonRow.view)),
                )
              : []),
            ...(loading ? [] : shown).map((row, index) => {
              const id = DataTableState.dataTableRowKey(
                row,
                options.columns,
                index,
                options.rowKey,
              );
              const checked = model.selected.includes(id);
              return h.view
                .key(id)
                .prop('role', 'row')
                .prop('accessibilityState', { selected: checked })
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  ...s.row.view,
                  borderBottomColor: theme.line,
                  ...(index === shown.length - 1 ? s.lastRow.view : {}),
                  ...(checked ? s.selected.view : {}),
                })
                .children(
                  options.selectable &&
                    table
                      .select(h.view, id)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'checkbox')
                      .prop('accessibilityLabel', fillLabel(labels.selectRow, { row: id }))
                      .prop('accessibilityState', { checked })
                      .style(s.checkboxCell.view)
                      .children(h.text.style(s.cell.text).children(checked ? '✓' : '○')),
                  ...options.columns.map((column) =>
                    h.view
                      .key(column.key)
                      .prop('role', 'cell')
                      .style({
                        ...s.cell.view,
                        flex: 1,
                        ...(column.align === 'end' ? { alignItems: 'flex-end' } : {}),
                      })
                      .children(
                        column.render
                          ? column.render(row[column.key], row)
                          : h.text
                              .style({
                                ...s.cell.text,
                                ...(column.emphasis ? { fontWeight: '500' } : {}),
                              })
                              .children(String(row[column.key] ?? '')),
                      ),
                  ),
                );
            }),
            !loading &&
              shown.length === 0 &&
              h.text
                .style({ ...s.empty.view, ...s.empty.text })
                .children(query ? fillLabel(labels.noMatches, { query }) : labels.empty),
          ),
        paged &&
          h.view.style(s.footer.view).children(
            h.text
              .style(s.footer.text)
              .children(fillLabel(labels.range, { start: rangeStart, end: rangeEnd, total })),
            h.view.style(s.pager.view).children(
              table
                .goToPage(h.view, Math.max(0, page - 1), prevDisabled)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', labels.previousPage)
                .prop('accessibilityState', { disabled: prevDisabled })
                .style({
                  ...s.pageButton.view,
                  ...(prevDisabled ? s.pageButtonDisabled.view : {}),
                })
                .children(h.text.style(s.pageButton.text).children(labels.previous)),
              table
                .goToPage(h.view, Math.min(pages - 1, page + 1), nextDisabled)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', labels.nextPage)
                .prop('accessibilityState', { disabled: nextDisabled })
                .style({
                  ...s.pageButton.view,
                  ...(nextDisabled ? s.pageButtonDisabled.view : {}),
                })
                .children(h.text.style(s.pageButton.text).children(labels.next)),
            ),
          ),
      );
    },
  });
}
