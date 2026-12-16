import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  FilterTableOptions,
  FilterTableTone,
} from '@repo/design-system/ui/filter-table-options';
import * as FilterTableState from '@repo/design-system/ui/filter-table-state';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { searchInput } from '@repo/design-system/ui/native/search-input';
import { filterTable as filterTableStyles } from '@repo/design-system/ui/native/styles/filter-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';

const toneKey = {
  neutral: 'Neutral',
  info: 'Info',
  success: 'Success',
  warning: 'Warning',
} as const satisfies globalThis.Record<FilterTableTone, string>;

const Control = Native.component({
  ...FilterTableState.filterTableSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...FilterTableState.filterTableState,
  view: (h, model) => {
    const { theme } = h.reads;
    const { label, columns, labels, status } = h.props;
    const s = filterTableStyles(theme);
    const dot = (tone: FilterTableTone) => s[`dot${toneKey[tone]}`];
    const pill = (tone: FilterTableTone) => s[`pill${toneKey[tone]}`];
    if (status === 'error') {
      return h.view.style(s.root.view).children(
        DataState.dataError(h, {
          message: h.props.errorMessage === '' ? labels.error : h.props.errorMessage,
          retryLabel: labels.retry,
          onRetry: h.props.canRetry ? FilterTableState.FilterTableMessage.Retried() : undefined,
        }),
      );
    }
    const loading = status === 'loading';
    const visible = FilterTableState.filterTableVisibleRows(h.props, model);
    const query = model.query.trim();
    return h.view.style(s.root.view).children(
      h.view.style(s.toolbar.view).children(
        searchInput(h, {
          value: model.query,
          attrs: { 'aria-label': labels.search, placeholder: labels.searchPlaceholder },
          onInput: (value) => FilterTableState.FilterTableMessage.Searched({ query: value }),
          onClear: () => FilterTableState.FilterTableMessage.Searched({ query: '' }),
        }),
        h.view
          .prop('accessibilityLabel', labels.filterBy)
          .style(s.chips.view)
          .children(
            ...FilterTableState.filterTableChips(h.props).map((chip) => {
              const active = model.filter === chip.key;
              return Pressable(h, {
                onPress: FilterTableState.FilterTableMessage.ChoseFilter({ key: chip.key }),
                props: { hitSlop: 6 },
              })
                .key(chip.key)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', chip.label)
                .prop('accessibilityState', { selected: active })
                .style({ ...s.chip.view, ...(active ? s.active.view : {}) })
                .children(
                  chip.tone !== undefined &&
                    h.view.style({ ...s.dot.view, ...dot(chip.tone).view }),
                  h.text
                    .style({ ...s.chip.text, ...(active ? s.active.text : {}) })
                    .children(chip.label),
                  h.view
                    .style({ ...s.count.view, ...(active ? s.countActive.view : {}) })
                    .children(
                      h.text
                        .style({ ...s.count.text, ...(active ? s.countActive.text : {}) })
                        .children(String(chip.count)),
                    ),
                );
            }),
          ),
      ),
      h.view
        .prop('role', 'table')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { busy: loading })
        .style(s.surface.view)
        .children(
          h.view
            .prop('role', 'row')
            .style({ ...s.row.view, ...s.heading.view })
            .children(
              ...columns.map((column) =>
                h.text
                  .key(column.id)
                  .prop('role', 'columnheader')
                  .style({ ...s.cell.view, ...s.heading.text, flexGrow: column.grow })
                  .children(column.label),
              ),
              h.text
                .prop('role', 'columnheader')
                .style({ ...s.cell.view, ...s.statusCell.view, ...s.heading.text })
                .children(labels.statusColumn),
            ),
          ...(loading
            ? globalThis.Array.from({ length: 4 }, (_, index) =>
                h.view
                  .key(`skeleton-${index}`)
                  .style(s.row.view)
                  .children(h.view.style({ ...s.cell.view, ...s.skeleton.view })),
              )
            : visible.map((row) => {
                const rowStatus = FilterTableState.filterTableStatusOf(h.props, row.status);
                const tone = pill(rowStatus.tone);
                return h.view
                  .key(row.id)
                  .prop('role', 'row')
                  .style(s.row.view)
                  .children(
                    ...columns.map((column, index) =>
                      h.text
                        .key(column.id)
                        .prop('role', 'cell')
                        .style({
                          ...s.cell.view,
                          ...s.cell.text,
                          ...(index === 0 ? s.primary.text : {}),
                          flexGrow: column.grow,
                        })
                        .children(row.cells[column.id] ?? ''),
                    ),
                    h.view
                      .prop('role', 'cell')
                      .style({ ...s.cell.view, ...s.statusCell.view })
                      .children(
                        h.view
                          .style({ ...s.pill.view, ...tone.view })
                          .children(
                            h.text
                              .style({ ...s.pill.text, ...tone.text })
                              .children(rowStatus.label),
                          ),
                      ),
                  );
              })),
          !loading &&
            visible.length === 0 &&
            h.text
              .style({ ...s.empty.view, ...s.empty.text })
              .children(FilterTableState.filterTableEmptyText(h.props, labels, query)),
        ),
    );
  },
});

/**
 * A table of rows with a status: a search box, a chip per status with its
 * count, and the rows that pass both. The caller owns the rows and hears the
 * filter and the search.
 */
export function filterTable<M>(h: ThemedH<M>, options: FilterTableOptions<M>) {
  return Control(h, FilterTableState.filterTableBindings(options));
}
