import { fillLabel } from '@repo/design-system/ui/labels';
import * as UiRecordsTableOptions from '@repo/design-system/ui/records-table-options';
import type {
  RecordsTableOptions,
  RecordStrength,
} from '@repo/design-system/ui/records-table-options';
import * as RecordsTableState from '@repo/design-system/ui/records-table-state';
import { recordsTable as s } from '@repo/design-system/ui/styles/records-table';
import * as DataState from '@repo/design-system/ui/web/internal/data-state';
import { recordsTableWeb } from '@repo/design-system/ui/web/internal/records-table.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { searchInput } from '@repo/design-system/ui/web/search-input';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const isFilter = (value: string): value is RecordStrength | 'all' =>
  value === 'all' || RecordsTableState.recordStrengths.some((strength) => strength === value);

/**
 * A CRM-style grid of companies: a search box, a strength filter, a bulk
 * action, a sticky header, selectable rows and a count. The caller owns the
 * records, the search, the filter and the selection.
 */
export const recordsTable = <M>(h: Html.H<M>, options: RecordsTableOptions<M>) => {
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
    return h.div.class(cls(s.root), options.className).children(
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
  const cell = () => h.td.class(cls(s.cell));
  return h.div.class(cls(s.root), options.className).children(
    h.div.class(cls(s.toolbar)).children(
      h.div.class(cls(s.search)).children(
        searchInput(h, {
          value: options.search ?? '',
          attrs: { 'aria-label': labels.search, placeholder: labels.search },
          ...(options.onSearch === undefined
            ? {}
            : { onInput: options.onSearch, onClear: () => options.onSearch?.('') }),
        }),
      ),
      h.select
        .attr('aria-label', labels.filterBy)
        .class(cls(s.control, recordsTableWeb.focus, recordsTableWeb.target))
        .on('change', ({ value }) => (isFilter(value) ? options.onFilter?.(value) : undefined))
        .children(
          (['all', ...RecordsTableState.recordStrengths] as const).map((value) =>
            h.option
              .key(value)
              .attr('value', value)
              .attr('selected', value === filter ? 'selected' : undefined)
              .children(value === 'all' ? labels.allStrengths : labels[value]),
          ),
        ),
      options.onBulkAction !== undefined &&
        h.button
          .attr('type', 'button')
          .attr('disabled', selected.length === 0 ? '' : undefined)
          .class(cls(s.action, recordsTableWeb.action, recordsTableWeb.focus))
          .on('click', options.onBulkAction())
          .children(fillLabel(labels.actions, { count: selected.length })),
    ),
    h.div
      .attrs({ role: 'region', 'aria-label': options.label, tabindex: '0' })
      .class(cls(s.scroller, recordsTableWeb.focus))
      .children(
        h.table
          .attrs({ 'aria-label': options.label, 'aria-busy': loading ? 'true' : undefined })
          .class(cls(s.table, recordsTableWeb.table))
          .children(
            h.thead.children(
              h.tr.children(
                columns.map((label) =>
                  h.th
                    .key(label)
                    .attr('scope', 'col')
                    .class(cls(s.head, recordsTableWeb.head))
                    .children(label),
                ),
              ),
            ),
            h.tbody.children(
              loading &&
                globalThis.Array.from({ length: 4 }, (_, index) =>
                  h.tr.key(`skeleton-${index}`).children(
                    h.td
                      .attr('colspan', String(columns.length))
                      .class(cls(s.cell))
                      .children(
                        skeleton(h, { className: cls(s.skeleton) }),
                        index === 0 && h.span.class(cls(a11y.hidden)).children(labels.loading),
                      ),
                  ),
                ),
              !loading &&
                rows.length === 0 &&
                h.tr.key('empty').children(
                  h.td
                    .attr('colspan', String(columns.length))
                    .class(cls(s.cell, s.muted, s.center))
                    .children(labels.empty),
                ),
              rows.map((row) => {
                const isSelected = selected.includes(row.id);
                return h.tr
                  .key(row.id)
                  .attr('aria-selected', isSelected ? 'true' : 'false')
                  .class(cls(s.row, recordsTableWeb.row, isSelected && s.selected))
                  .children(
                    h.th
                      .attr('scope', 'row')
                      .class(cls(s.cell, s.name))
                      .children(
                        options.onSelect !== undefined &&
                          h.label.class(cls(recordsTableWeb.checkTarget)).children(
                            h.input
                              .attr('type', 'checkbox')
                              .attr('aria-label', fillLabel(labels.selectRow, { name: row.name }))
                              .attr('checked', isSelected ? 'checked' : undefined)
                              .class(cls(recordsTableWeb.checkbox))
                              .on('change', ({ checked }) => options.onSelect?.(row.id, checked)),
                          ),
                        row.name,
                      ),
                    cell().children(
                      row.tags.map((tag) =>
                        h.span.key(tag).class(cls(s.tag, recordsTableWeb.tag)).children(tag),
                      ),
                    ),
                    cell().children(row.last),
                    cell().children(labels[row.strength]),
                    cell().children(row.website ?? labels.noLink),
                  );
              }),
            ),
            h.tfoot.children(
              h.tr.children(
                h.td
                  .attr('colspan', String(columns.length))
                  .class(cls(s.cell, s.muted))
                  .children(
                    loading
                      ? ''
                      : fillLabel(rows.length === 1 ? labels.countOne : labels.count, {
                          count: rows.length,
                        }),
                  ),
              ),
            ),
          ),
      ),
  );
};
