import type {
  FilterTableOptions,
  FilterTableTone,
} from '@repo/design-system/ui/filter-table-options';
import * as FilterTableState from '@repo/design-system/ui/filter-table-state';
import { filterTable as filterTableStyles } from '@repo/design-system/ui/styles/filter-table';
import * as DataState from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { searchInput } from '@repo/design-system/ui/web/search-input';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const dotStyle: globalThis.Record<FilterTableTone, typeof filterTableStyles.dotNeutral> = {
  neutral: filterTableStyles.dotNeutral,
  info: filterTableStyles.dotInfo,
  success: filterTableStyles.dotSuccess,
  warning: filterTableStyles.dotWarning,
};
const pillStyle: globalThis.Record<FilterTableTone, typeof filterTableStyles.pillNeutral> = {
  neutral: filterTableStyles.pillNeutral,
  info: filterTableStyles.pillInfo,
  success: filterTableStyles.pillSuccess,
  warning: filterTableStyles.pillWarning,
};

const Control = Html.component(FilterTableState.filterTableSpec).make({
  ...FilterTableState.filterTableState,
  view: (h, model) => {
    const { label, columns, labels, className, status } = h.props;
    const visible = FilterTableState.filterTableVisibleRows(h.props, model);
    const cell = (grow: number, primary: boolean) =>
      h.span
        .attr('role', 'cell')
        .class(cls(filterTableStyles.cell, primary && filterTableStyles.primary))
        .style({ flexGrow: String(grow) });
    if (status === 'error') {
      return h.div.class(cls(filterTableStyles.root), className).children(
        DataState.dataError(h, {
          message: h.props.errorMessage === '' ? labels.error : h.props.errorMessage,
          retryLabel: labels.retry,
          onRetry: h.props.canRetry ? FilterTableState.FilterTableMessage.Retried() : undefined,
        }),
      );
    }
    const loading = status === 'loading';
    const query = model.query.trim();
    return h.div.class(cls(filterTableStyles.root), className).children(
      h.div.class(cls(filterTableStyles.toolbar)).children(
        searchInput(h, {
          value: model.query,
          attrs: { 'aria-label': labels.search, placeholder: labels.searchPlaceholder },
          onInput: (value) => FilterTableState.FilterTableMessage.Searched({ query: value }),
          onClear: () => FilterTableState.FilterTableMessage.Searched({ query: '' }),
        }),
        h.div
          .attrs({ role: 'group', 'aria-label': labels.filterBy })
          .class(cls(filterTableStyles.chips))
          .children(
            FilterTableState.filterTableChips(h.props).map((chip) => {
              const active = model.filter === chip.key;
              return h.button
                .key(chip.key)
                .attrs({ type: 'button', 'aria-pressed': active ? 'true' : 'false' })
                .class(cls(filterTableStyles.chip, active && filterTableStyles.active))
                .on('click', FilterTableState.FilterTableMessage.ChoseFilter({ key: chip.key }))
                .children(
                  chip.tone !== undefined &&
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(cls(filterTableStyles.dot, dotStyle[chip.tone])),
                  chip.label,
                  h.span
                    .class(cls(filterTableStyles.count, active && filterTableStyles.countActive))
                    .children(String(chip.count)),
                );
            }),
          ),
      ),
      h.div
        .attrs({ role: 'region', 'aria-label': label, tabindex: '0' })
        .class(cls(filterTableStyles.surface))
        .children(
          h.div
            .attrs({
              role: 'table',
              'aria-label': label,
              'aria-busy': loading ? 'true' : undefined,
            })
            .children(
              h.div
                .attr('role', 'row')
                .class(cls(filterTableStyles.row, filterTableStyles.heading))
                .children(
                  columns.map((column) =>
                    h.span
                      .key(column.id)
                      .attr('role', 'columnheader')
                      .class(cls(filterTableStyles.cell))
                      .style({ flexGrow: String(column.grow) })
                      .children(column.label),
                  ),
                  h.span
                    .attr('role', 'columnheader')
                    .class(cls(filterTableStyles.cell, filterTableStyles.statusCell))
                    .children(labels.statusColumn),
                ),
              loading
                ? globalThis.Array.from({ length: 4 }, (_, index) =>
                    h.div
                      .key(`skeleton-${index}`)
                      .attr('role', 'row')
                      .class(cls(filterTableStyles.row))
                      .children(
                        h.span
                          .attr('role', 'cell')
                          .class(cls(filterTableStyles.cell))
                          .children(
                            skeleton(h, { className: cls(filterTableStyles.skeleton) }),
                            index === 0 && h.span.class(cls(a11y.hidden)).children(labels.loading),
                          ),
                      ),
                  )
                : visible.map((row) => {
                    const rowStatus = FilterTableState.filterTableStatusOf(h.props, row.status);
                    return h.div
                      .key(row.id)
                      .attr('role', 'row')
                      .class(cls(filterTableStyles.row))
                      .children(
                        columns.map((column, index) =>
                          cell(column.grow, index === 0)
                            .key(column.id)
                            .children(row.cells[column.id] ?? ''),
                        ),
                        h.span
                          .attr('role', 'cell')
                          .class(cls(filterTableStyles.cell, filterTableStyles.statusCell))
                          .children(
                            h.span
                              .class(cls(filterTableStyles.pill, pillStyle[rowStatus.tone]))
                              .children(rowStatus.label),
                          ),
                      );
                  }),
            ),
          !loading &&
            visible.length === 0 &&
            h.div
              .class(cls(filterTableStyles.empty))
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
export function filterTable<M>(h: Html.H<M>, options: FilterTableOptions<M>) {
  return Control(h, FilterTableState.filterTableBindings(options));
}
