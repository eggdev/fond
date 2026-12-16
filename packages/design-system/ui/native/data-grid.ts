import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DataGridOptions } from '@repo/design-system/ui/data-grid-options';
import * as DataGridState from '@repo/design-system/ui/data-grid-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { select } from '@repo/design-system/ui/native/select';
import { dataGrid as dataGridStyles } from '@repo/design-system/ui/native/styles/data-grid';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { ChevronLeft, ChevronRight } from 'lucide';

/** A column without a width takes this much, and more when the grid is wider. */
const flexibleWidth = 160;

const Control = Native.component({
  ...DataGridState.dataGridSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...DataGridState.dataGridState,
  view: (h, model) => {
    const { columns, pageSizes, label, labels, status } = h.props;
    const format = { locale: h.props.locale, currency: h.props.currency };
    const { theme } = h.reads;
    const s = dataGridStyles(theme);
    const { visible, pages, page, range } = DataGridState.dataGridPage(h.props, model);
    const id = h.id('data-grid');
    const width = columns.reduce((sum, c) => sum + (c.width > 0 ? c.width : flexibleWidth), 0);
    const cellSize = (c: (typeof columns)[number]) =>
      c.width > 0 ? { width: c.width } : { flexGrow: 1, flexBasis: flexibleWidth };
    const pageButton = (
      key: string,
      name: string,
      target: number,
      disabled: boolean,
      current: boolean,
      icon?: typeof ChevronLeft,
    ) =>
      Pressable(h, {
        onPress: disabled ? undefined : DataGridState.dataGridMessage.WentTo({ page: target }),
      })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', name)
        .prop('accessibilityState', { disabled, selected: current })
        .prop('disabled', disabled)
        .style({
          ...s.pageButton.view,
          ...(icon ? s.pageIcon.view : {}),
          ...(current ? { backgroundColor: theme.hover } : {}),
          ...(disabled ? s.pageDisabled.view : {}),
        })
        .children(
          icon
            ? uiIcon(h, { icon, size: 16, color: theme.fg })
            : h.text
                .style({ ...s.label.text, color: current ? theme.fg : theme.fgMuted })
                .children(String(target + 1)),
        );

    if (status === 'error') {
      return h.view.style(s.root.view).children(
        DataState.dataError(h, {
          message: h.props.errorMessage === '' ? labels.error : h.props.errorMessage,
          retryLabel: labels.retry,
          onRetry: h.props.canRetry ? DataGridState.dataGridMessage.Retried() : undefined,
        }),
      );
    }
    const loading = status === 'loading';
    return h.view.style(s.root.view).children(
      h.scroll.horizontal().children(
        h.view
          .prop('accessible', true)
          .prop('role', 'table')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { busy: loading })
          .style({ minWidth: '100%', width })
          .children(
            h.view
              .prop('role', 'row')
              .style({ flexDirection: 'row' })
              .children(
                ...columns.map((c) => {
                  const active = model.sortColumn === c.id;
                  const direction = DataGridState.dataGridAriaSort(c.id, model);
                  return h.view
                    .key(c.id)
                    .style({ ...s.head.view, ...cellSize(c) })
                    .children(
                      c.sortable
                        ? Pressable(h, {
                            onPress: DataGridState.dataGridMessage.Sorted({ column: c.id }),
                          })
                            .prop('accessible', true)
                            .prop('accessibilityRole', 'button')
                            .prop('accessibilityLabel', c.label)
                            .prop('accessibilityState', { selected: active })
                            .prop('accessibilityValue', { text: direction })
                            .style({ ...s.headBox.view, ...s.sort.view, alignSelf: 'center' })
                            .children(
                              h.text
                                .style({
                                  ...s.sort.text,
                                  fontWeight: s.head.text.fontWeight,
                                  color: theme.fgMuted,
                                })
                                .children(c.label),
                              uiIcon(h, {
                                icon: DataGridState.dataGridSortIcon[direction],
                                size: 13,
                                color: theme.fgMuted,
                              }),
                            )
                        : h.view
                            .style(s.headBox.view)
                            .children(
                              h.text.style({ ...s.sort.text, ...s.head.text }).children(c.label),
                            ),
                    );
                }),
              ),
            ...(loading
              ? globalThis.Array.from({ length: model.size }, (_, index) =>
                  h.view
                    .key(`${id}-skeleton-${index}`)
                    .style(s.cell.view)
                    .children(
                      h.view
                        .prop('accessibilityLabel', index === 0 ? labels.loading : undefined)
                        .style(s.skeleton.view),
                    ),
                )
              : []),
            ...(!loading && visible.length === 0
              ? [
                  h.view
                    .key(`${id}-empty`)
                    .prop('role', 'row')
                    .style({ ...s.cell.view, justifyContent: 'center' })
                    .children(
                      h.text
                        .style({ ...s.root.text, color: theme.fgMuted, textAlign: 'center' })
                        .children(labels.empty),
                    ),
                ]
              : []),
            ...(loading ? [] : visible).map((row, index) =>
              h.view
                .key(`${id}-row-${String(row['id'])}`)
                .prop('role', 'row')
                .style({
                  flexDirection: 'row',
                  ...(index < visible.length - 1
                    ? {
                        borderBottomWidth: s.cellRule.view.borderBottomWidth,
                        borderBottomColor: theme.line,
                      }
                    : {}),
                })
                .children(
                  ...columns.map((c) => {
                    const value = row[c.id];
                    return h.view
                      .key(c.id)
                      .prop('role', 'cell')
                      .style({ ...s.cell.view, ...cellSize(c) })
                      .children(
                        c.kind === 'stack'
                          ? h.view
                              .style(s.stack.view)
                              .children(
                                h.text
                                  .style({ ...s.root.text, ...s.strong.text })
                                  .children(String(value ?? '')),
                                c.secondary !== '' &&
                                  h.text
                                    .style({ ...s.root.text, color: theme.fgMuted })
                                    .children(String(row[c.secondary] ?? '')),
                              )
                          : h.text
                              .style(s.root.text)
                              .children(DataGridState.dataGridText(c, value, format)),
                      );
                  }),
                ),
            ),
          ),
      ),
      h.view
        .style({ ...s.footer.view, flexDirection: 'column', justifyContent: 'center' })
        .children(
          h.view
            .style({ ...s.footerPages.view, flexDirection: 'column', justifyContent: 'center' })
            .children(
              h.view
                .style(s.pager.view)
                .children(
                  pageButton('prev', labels.previousPage, page - 1, page === 0, false, ChevronLeft),
                  ...DataGridState.dataGridWindow(page, pages).map((p) =>
                    pageButton(
                      `page-${p}`,
                      fillLabel(labels.goToPage, { page: p + 1 }),
                      p,
                      false,
                      p === page,
                    ),
                  ),
                  pageButton(
                    'next',
                    labels.nextPage,
                    page + 1,
                    page >= pages - 1,
                    false,
                    ChevronRight,
                  ),
                ),
              h.text
                .prop('accessibilityLiveRegion', 'polite')
                .style({ ...s.range.text, ...s.label.text })
                .children(range),
            ),
          h.view.style({ ...s.footerRows.view, justifyContent: 'center' }).children(
            h.text.style(s.label.text).children(labels.rowsPerPage),
            select(h, {
              key: `${id}-size`,
              value: String(model.size),
              onValueChange: (value) =>
                DataGridState.dataGridMessage.ResizedPage({ size: Number(value) }),
              items: pageSizes.map((n) => ({ value: String(n), label: String(n) })),
              view: (p) => [
                p.trigger({ size: 'sm', attrs: { 'aria-label': labels.rowsPerPage } }, p.value()),
                p.content({}, ...pageSizes.map((n) => p.item({ value: String(n) }))),
              ],
            }),
          ),
        ),
    );
  },
});

/**
 * A table with sortable column headers and pagination. A header button cycles
 * ascending, descending, off; the footer picks rows per page and walks the pages.
 * The table scrolls sideways when the screen is narrower than its columns.
 */
export function dataGrid<M>(h: ThemedH<M>, options: DataGridOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: DataGridState.dataGridProps(options),
    onEmit: DataGridState.dataGridEmit(options),
  });
}
