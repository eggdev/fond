import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxSortableTableOptions } from '@repo/design-system/ui/ix-sortable-table-options';
import * as IxSortableTableState from '@repo/design-system/ui/ix-sortable-table-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixSortableTable as ixSortableTableStyles } from '@repo/design-system/ui/native/styles/ix-sortable-table';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { ArrowUp, Check } from 'lucide';

const IxSortableTableControl = Native.component({
  ...IxSortableTableState.ixSortableSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({
    internal: $.props.defaultSort ?? null,
    marked: null,
    touched: false,
  }),
  update: {
    Toggled: ($, { columnId }) => {
      const controlled = $.props.sort !== undefined;
      const current = IxSortableTableState.currentIxSort($.props, $.model);
      const next = IxSortableTableState.nextIxSort(current, columnId, $.props.restoreOriginal);
      const draft = (
        controlled ? $.evolve({ touched: true }) : $.evolve({ internal: next, touched: true })
      ).emit(IxSortableTableState.ixSortableEvents.SortChanged({ sort: next }));
      return $.reads.theme.reducedMotion ? draft : draft.viewTransition([LayoutAnimation.spring]);
    },
    MarkToggled: ($, { id }) => {
      const next = $.model.marked === id ? null : id;
      const step = $.evolve({ marked: next }).emit(
        IxSortableTableState.ixSortableEvents.MarkChanged({ id: next }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => ({
    sort: IxSortableTableState.currentIxSort(p.props, model),
    marked: model.marked,
    touched: model.touched,
    header: p.part('view', (view, columnId: string, label: string, selected: boolean) =>
      Pressable({ view }, { onPress: IxSortableTableState.ixSortableMessage.Toggled({ columnId }) })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { selected }),
    ),
    mark: p.part('view', (view, id: string, label: string, checked: boolean) =>
      Pressable({ view }, { onPress: IxSortableTableState.ixSortableMessage.MarkToggled({ id }) })
        .prop('accessible', true)
        .prop('accessibilityRole', 'checkbox')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { checked }),
    ),
  }),
});

function columnFlex(width: string | undefined): {
  readonly flex?: number;
  readonly width?: number;
} {
  if (width !== undefined && width.endsWith('px')) {
    const parsed = Number(width.slice(0, -2));
    if (Number.isFinite(parsed)) {
      return { width: parsed };
    }
  }
  return { flex: 1 };
}

function formatCellFallback(raw: string | number | null | undefined): string {
  return raw === null || raw === undefined || raw === '' ? '—' : String(raw);
}

export function ixSortableTable<M, T, R = never>(
  h: ThemedH<M>,
  options: IxSortableTableOptions<M, T, Exclude<View.Content<M, R>, View.Text>>,
) {
  const rowHeight = options.rowHeight ?? 44;
  const markable = options.markable ?? false;
  const styles = ixSortableTableStyles(h.reads.theme);

  return IxSortableTableControl(h, {
    key: options.key,
    props: {
      ...(options.sort === undefined ? {} : { sort: options.sort }),
      ...(options.defaultSort === undefined ? {} : { defaultSort: options.defaultSort }),
      restoreOriginal: true,
    },
    onEmit: {
      SortChanged: ({ sort }) => options.onSortChange?.(sort),
      MarkChanged: ({ id }) => options.onMarkChange?.(id),
    },
    view: (parts) => {
      const { marked, sort: current } = parts;
      const ordered = IxSortableTableState.orderIxSortableRows(
        options.rows,
        options.columns,
        options.getRowId,
        current,
      );
      const nameOf = (row: T) =>
        options.getRowLabel?.(row) ??
        String(options.columns[0]?.value?.(row) ?? options.getRowId(row));

      return h.view
        .prop('accessibilityLabel', options.label)
        .style(styles.root.view)
        .children(
          h.view.style(styles.headerRow.view).children(
            markable && h.view.key('follow').style(styles.markCell.view),
            ...options.columns.map((column) => {
              const state = IxSortableTableState.ariaSortState(current, column.id);
              const active = state !== 'none';
              const end = column.align === 'end';
              const sizing = columnFlex(column.width);
              const label = state === 'none' ? column.header : `${column.header}, ${state}`;
              return h.view
                .key(column.id)
                .style({ ...styles.headerCell.view, ...sizing })
                .children(
                  column.sortable === false
                    ? h.text
                        .prop('numberOfLines', 1)
                        .style(styles.headerTextStatic.text)
                        .children(column.header.toUpperCase())
                    : parts
                        .header(h.view, column.id, label, active)
                        .style({
                          ...styles.headerButton.view,
                          ...(end && styles.headerButtonEnd.view),
                        })
                        .children(
                          h.text
                            .prop('numberOfLines', 1)
                            .style({
                              ...styles.headerText.text,
                              ...(active && styles.headerTextActive.text),
                            })
                            .children(column.header.toUpperCase()),
                          active &&
                            h.view
                              .style({
                                ...styles.arrow.view,
                                transform: [{ rotate: state === 'descending' ? '180deg' : '0deg' }],
                              })
                              .children(
                                icon(h, {
                                  icon: ArrowUp,
                                  size: 11,
                                  strokeWidth: 2,
                                  color: h.reads.theme.fg,
                                }),
                              ),
                        ),
                );
            }),
          ),
          h.view
            .style({
              ...styles.body.view,
              ...(options.maxHeight === undefined ? {} : { maxHeight: options.maxHeight }),
            })
            .children(
              options.rows.length === 0 &&
                h.view
                  .key('empty')
                  .style({ ...styles.emptyRow.view, height: rowHeight })
                  .children(h.text.style(styles.cellSecondary.text).children('No rows')),
              ...ordered.map(({ id, row, index }) => {
                const isMarked = markable && marked === id;
                return h.view
                  .key(id)
                  .style({
                    ...styles.row.view,
                    height: rowHeight,
                    ...(index > 0 && styles.rowDivided.view),
                    ...(isMarked && styles.rowMarked.view),
                  })
                  .children(
                    markable &&
                      h.view
                        .key('mark')
                        .style(styles.markCell.view)
                        .children(
                          parts
                            .mark(h.view, id, `Follow ${nameOf(row)}`, isMarked)
                            .style({
                              ...styles.markButton.view,
                              ...(isMarked && styles.markButtonActive.view),
                            })
                            .children(
                              isMarked &&
                                icon(h, {
                                  icon: Check,
                                  size: 11,
                                  strokeWidth: 2.2,
                                  color: h.reads.theme.onAccent,
                                }),
                            ),
                        ),
                    ...options.columns.map((column, colIndex) => {
                      const raw = column.value?.(row);
                      const content = column.cell ? column.cell(row) : formatCellFallback(raw);
                      const sizing = columnFlex(column.width);
                      const textStyle =
                        colIndex === 0 ? styles.cellPrimary.text : styles.cellSecondary.text;
                      return h.view
                        .key(column.id)
                        .style({
                          ...styles.cell.view,
                          ...sizing,
                          ...(column.align === 'end' && styles.cellEnd.view),
                        })
                        .children(
                          typeof content === 'string'
                            ? h.text.prop('numberOfLines', 1).style(textStyle).children(content)
                            : content,
                        );
                    }),
                  );
              }),
            ),
        );
    },
  });
}
