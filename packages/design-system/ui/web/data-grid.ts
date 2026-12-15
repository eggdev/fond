import type { DataGridOptions } from '@repo/design-system/ui/data-grid-options';
import type { DataGridColumnProps, DataGridRowProps } from '@repo/design-system/ui/data-grid-state';
import * as DataGridState from '@repo/design-system/ui/data-grid-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { dataGrid as dataGridStyles } from '@repo/design-system/ui/styles/data-grid';
import { icon } from '@repo/design-system/ui/web/icon';
import * as DataState from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { select } from '@repo/design-system/ui/web/select';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

type Style = false | null | undefined | stylex.StaticStyles;
const styles = (...values: ReadonlyArray<Style>) => stylex.props(...values).className;

const Control = Html.component(DataGridState.dataGridSpec).make({
  ...DataGridState.dataGridState,
  view: (h, model) => {
    const { columns, pageSizes, label, className, labels, status } = h.props;
    const format = { locale: h.props.locale, currency: h.props.currency };
    const id = h.id('data-grid');
    const { visible, pages, page, range } = DataGridState.dataGridPage(h.props, model);
    const cell = (column: DataGridColumnProps, row: DataGridRowProps) => {
      const value = row[column.id];
      if (column.kind === 'stack') {
        return h.div
          .class(styles(dataGridStyles.stack))
          .children(
            h.span.class(styles(dataGridStyles.strong)).children(String(value ?? '')),
            column.secondary === ''
              ? ''
              : h.span
                  .class(styles(dataGridStyles.muted))
                  .children(String(row[column.secondary] ?? '')),
          );
      }
      if (column.kind === 'currency' || column.kind === 'number') {
        return h.span
          .class(styles(dataGridStyles.numeric))
          .children(DataGridState.dataGridText(column, value, format));
      }
      return DataGridState.dataGridText(column, value, format);
    };
    const pageButton = (key: string, ...extra: ReadonlyArray<Style>) =>
      h.button
        .key(key)
        .attr('type', 'button')
        .class(styles(dataGridStyles.pageButton, ...extra));

    if (status === 'error') {
      return h.div.class(styles(dataGridStyles.root), className).children(
        DataState.dataError(h, {
          message: h.props.errorMessage === '' ? labels.error : h.props.errorMessage,
          retryLabel: labels.retry,
          onRetry: h.props.canRetry ? DataGridState.dataGridMessage.Retried() : undefined,
        }),
      );
    }
    const loading = status === 'loading';
    return h.div.class(styles(dataGridStyles.root), className).children(
      h.div
        .attr('data-slot', 'data-grid')
        .class(styles(dataGridStyles.frame))
        .children(
          h.div.class(styles(dataGridStyles.scroll)).children(
            h.table
              .attr('aria-label', label)
              .attr('aria-busy', loading ? 'true' : undefined)
              .class(styles(dataGridStyles.table))
              .children(
                h.colgroup.children(
                  ...columns.map((c) =>
                    h.col.key(c.id).style(c.width > 0 ? { width: `${c.width}px` } : {}),
                  ),
                ),
                h.thead.children(
                  h.tr.children(
                    ...columns.map((c) =>
                      h.th
                        .key(c.id)
                        .attr('scope', 'col')
                        .attr(
                          'aria-sort',
                          c.sortable ? DataGridState.dataGridAriaSort(c.id, model) : undefined,
                        )
                        .attr('data-col-id', c.id)
                        .class(styles(dataGridStyles.head))
                        .children(
                          c.sortable
                            ? h.div
                                .class(styles(dataGridStyles.headBox, dataGridStyles.headBoxSort))
                                .children(
                                  h.button
                                    .attr('type', 'button')
                                    .class(styles(dataGridStyles.sort))
                                    .on(
                                      'click',
                                      DataGridState.dataGridMessage.Sorted({ column: c.id }),
                                    )
                                    .children(
                                      c.label,
                                      icon(h, {
                                        icon: DataGridState.dataGridSortIcon[
                                          DataGridState.dataGridAriaSort(c.id, model)
                                        ],
                                        size: 13,
                                      }),
                                    ),
                                )
                            : h.div.class(styles(dataGridStyles.headBox)).children(c.label),
                        ),
                    ),
                  ),
                ),
                h.tbody.children(
                  ...(loading
                    ? globalThis.Array.from({ length: model.size }, (_, index) =>
                        h.tr.key(`${id}-skeleton-${index}`).children(
                          h.td
                            .attr('colspan', String(columns.length))
                            .class(styles(dataGridStyles.cell))
                            .children(
                              skeleton(h, { className: styles(dataGridStyles.skeleton) }),
                              index === 0 &&
                                h.span.class(styles(a11y.hidden)).children(labels.loading),
                            ),
                        ),
                      )
                    : []),
                  ...(!loading && visible.length === 0
                    ? [
                        h.tr
                          .key(`${id}-empty`)
                          .children(
                            h.td
                              .attr('colspan', String(columns.length))
                              .class(styles(dataGridStyles.cell, dataGridStyles.muted))
                              .style({ textAlign: 'center' })
                              .children(labels.empty),
                          ),
                      ]
                    : []),
                  ...(loading ? [] : visible).map((row, index) =>
                    h.tr
                      .key(`${id}-row-${String(row['id'])}`)
                      .attr('data-row-id', String(row['id']))
                      .class(styles(dataGridStyles.row))
                      .children(
                        ...columns.map((c) =>
                          h.td
                            .key(c.id)
                            .class(
                              styles(
                                dataGridStyles.cell,
                                index < visible.length - 1 && dataGridStyles.cellRule,
                              ),
                            )
                            .children(cell(c, row)),
                        ),
                      ),
                  ),
                ),
              ),
          ),
        ),
      h.div
        .attr('data-slot', 'data-grid-pagination')
        .class(styles(dataGridStyles.footer))
        .children(
          h.div.class(styles(dataGridStyles.footerRows)).children(
            h.div.class(styles(dataGridStyles.label)).children(labels.rowsPerPage),
            h.div.class(styles(dataGridStyles.selectBox)).children(
              select(h, {
                key: `${id}-size`,
                value: String(model.size),
                onValueChange: (value) =>
                  DataGridState.dataGridMessage.ResizedPage({ size: Number(value) }),
                items: pageSizes.map((n) => ({ value: String(n), label: String(n) })),
                view: (s) => [
                  s.trigger({ size: 'sm', attrs: { 'aria-label': labels.rowsPerPage } }, s.value()),
                  s.content({}, ...pageSizes.map((n) => s.item({ value: String(n) }))),
                ],
              }),
            ),
          ),
          h.div.class(styles(dataGridStyles.footerPages)).children(
            h.div.attr('aria-live', 'polite').class(styles(dataGridStyles.range)).children(range),
            h.div.class(styles(dataGridStyles.pager)).children(
              pageButton('prev', dataGridStyles.pageIcon, page === 0 && dataGridStyles.pageDisabled)
                .attr('disabled', page === 0 ? '' : undefined)
                .on('click', DataGridState.dataGridMessage.WentTo({ page: page - 1 }))
                .children(
                  h.span.class(styles(a11y.hidden)).children(labels.previousPage),
                  icon(h, { icon: ChevronLeft, size: 16 }),
                ),
              ...DataGridState.dataGridWindow(page, pages).map((p) =>
                pageButton(`page-${p}`, p === page && dataGridStyles.pageCurrent)
                  .attr('aria-label', fillLabel(labels.goToPage, { page: p + 1 }))
                  .attr('aria-current', p === page ? 'page' : undefined)
                  .on('click', DataGridState.dataGridMessage.WentTo({ page: p }))
                  .children(String(p + 1)),
              ),
              pageButton(
                'next',
                dataGridStyles.pageIcon,
                page >= pages - 1 && dataGridStyles.pageDisabled,
              )
                .attr('disabled', page >= pages - 1 ? '' : undefined)
                .on('click', DataGridState.dataGridMessage.WentTo({ page: page + 1 }))
                .children(
                  h.span.class(styles(a11y.hidden)).children(labels.nextPage),
                  icon(h, { icon: ChevronRight, size: 16 }),
                ),
            ),
          ),
        ),
    );
  },
});

/**
 * A table with sortable column headers and pagination. A header button cycles
 * ascending, descending, off; the footer picks rows per page and walks the pages.
 */
export function dataGrid<M>(h: Html.H<M>, options: DataGridOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: DataGridState.dataGridProps(options),
    onEmit: DataGridState.dataGridEmit(options),
  });
}
