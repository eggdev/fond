import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DiffTableOptions } from '@repo/design-system/ui/diff-table-options';
import * as DiffTableState from '@repo/design-system/ui/diff-table-state';
import { diffTable as diffTableStyles } from '@repo/design-system/ui/native/styles/diff-table';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const signs = { added: '+', removed: '−', unchanged: '' } as const;

const Control = Native.component({
  ...DiffTableState.diffTableSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...DiffTableState.diffTableState,
  view: (h, model) => {
    const s = diffTableStyles(h.reads.theme);
    const { title, columns, labels } = h.props;
    const rows = DiffTableState.diffTableRows(h.props, model);
    return h.view.style({ ...s.root.view, ...s.card.view }).children(
      h.view.style(s.heading.view).children(
        h.text.style({ ...s.title.view, ...s.title.text }).children(title),
        Pressable(h, {
          onPress: DiffTableState.diffTableMessage.ToggledFilter(),
          props: { hitSlop: 6 },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', labels.changedOnly)
          .prop('accessibilityState', { selected: model.changedOnly })
          .style({
            ...s.filter.view,
            justifyContent: 'center',
            ...(model.changedOnly && s.active.view),
          })
          .children(
            h.text
              .style({ ...s.filter.text, ...(model.changedOnly && s.active.text) })
              .children(labels.changedOnly),
          ),
      ),
      h.view.style(s.row.view).children(
        h.view.style({ ...s.cell.view, ...s.sign.view }),
        columns.map((column) =>
          h.view
            .key(column.id)
            .style(s.cell.view)
            .children(h.text.style({ ...s.cell.text, ...s.headCell.text }).children(column.label)),
        ),
      ),
      rows.length === 0
        ? h.text.style({ ...s.empty.view, ...s.empty.text }).children(labels.empty)
        : rows.map((row) => {
            const selected = model.selected === row.id;
            const removed = row.change === 'removed';
            const added = row.change === 'added';
            const word = DiffTableState.changeWord(labels, row.change);
            const first = row.cells[columns[0]?.id ?? ''] ?? '';
            const tone = { ...(removed && s.removed.text), ...(added && s.added.text) };
            return Pressable(h, {
              onPress: DiffTableState.diffTableMessage.Selected({ id: row.id }),
            })
              .key(row.id)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', word === '' ? first : `${word}: ${first}`)
              .prop('accessibilityState', { selected })
              .style({
                ...s.row.view,
                ...(removed && s.removedRow.view),
                ...(added && s.addedRow.view),
                ...(selected && s.selectedRow.view),
              })
              .children(
                h.view
                  .style({ ...s.cell.view, ...s.sign.view })
                  .children(h.text.style({ ...s.sign.text, ...tone }).children(signs[row.change])),
                columns.map((column) =>
                  h.view
                    .key(column.id)
                    .style(s.cell.view)
                    .children(
                      h.text
                        .style({
                          ...s.cell.text,
                          ...tone,
                          textDecorationLine: removed ? 'line-through' : 'none',
                        })
                        .children(row.cells[column.id] ?? ''),
                    ),
                ),
              );
          }),
    );
  },
});

/**
 * Proposed edits to a table: added rows in green with a plus, removed rows
 * struck through in red with a minus, and "Added" or "Removed" in each row's
 * accessible name. A toggle shows only the changed rows; a row selects on press.
 */
export function diffTable<M>(h: ThemedH<M>, options: DiffTableOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: DiffTableState.diffTableProps(options),
    onEmit: { SelectionChanged: ({ id }) => options.onRowSelect?.(id) },
  });
}
