import type { DiffTableOptions } from '@repo/design-system/ui/diff-table-options';
import * as DiffTableState from '@repo/design-system/ui/diff-table-state';
import { diffTable as s } from '@repo/design-system/ui/styles/diff-table';
import { diffTableWeb as web } from '@repo/design-system/ui/web/internal/diff-table.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

type Style = false | null | undefined | stylex.StaticStyles;
const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className;

const signs = { added: '+', removed: '−', unchanged: '' } as const;

/** Enter and Space select a row, as a click does. */
const activate =
  <Msg>(message: Msg) =>
  ({ key }: { readonly key: string }) =>
    key === 'Enter' || key === ' ' ? message : undefined;

const Control = Html.component(DiffTableState.diffTableSpec).make({
  ...DiffTableState.diffTableState,
  view: (h, model) => {
    const { title, columns, labels, className } = h.props;
    const rows = DiffTableState.diffTableRows(h.props, model);
    return h.div.class(css(s.root), className).children(
      h.div.class(css(s.card)).children(
        h.div.class(css(s.heading)).children(
          h.span.class(css(s.title)).children(title),
          h.button
            .attrs({ type: 'button', 'aria-pressed': model.changedOnly ? 'true' : 'false' })
            .class(css(s.filter, web.filter, model.changedOnly && s.active))
            .on('click', DiffTableState.diffTableMessage.ToggledFilter())
            .children(labels.changedOnly),
        ),
        h.div.class(css(web.scroll)).children(
          h.table
            .attr('aria-label', title)
            .class(css(web.table))
            .children(
              h.thead.children(
                h.tr.class(css(s.row)).children(
                  h.th
                    .attrs({ scope: 'col', 'aria-hidden': 'true' })
                    .class(css(s.headCell, s.sign)),
                  columns.map((column) =>
                    h.th
                      .key(column.id)
                      .attr('scope', 'col')
                      .class(css(s.headCell))
                      .children(column.label),
                  ),
                ),
              ),
              h.tbody.children(
                rows.length === 0
                  ? h.tr.children(
                      h.td
                        .attr('colspan', String(columns.length + 1))
                        .class(css(s.empty))
                        .children(labels.empty),
                    )
                  : rows.map((row) => {
                      const selected = model.selected === row.id;
                      const removed = row.change === 'removed';
                      const added = row.change === 'added';
                      const word = DiffTableState.changeWord(labels, row.change);
                      return h.tr
                        .key(row.id)
                        .attrs({
                          tabindex: '0',
                          'aria-selected': selected ? 'true' : 'false',
                          'data-change': row.change,
                          'data-selected': String(selected),
                        })
                        .class(
                          css(
                            s.row,
                            web.row,
                            removed && s.removedRow,
                            added && s.addedRow,
                            selected && s.selectedRow,
                          ),
                        )
                        .on('click', DiffTableState.diffTableMessage.Selected({ id: row.id }))
                        .on(
                          'keydown',
                          activate(DiffTableState.diffTableMessage.Selected({ id: row.id })),
                          {
                            preventDefault: true,
                          },
                        )
                        .children(
                          h.td
                            .attr('aria-hidden', 'true')
                            .class(
                              css(s.cell, web.cell, s.sign, removed && s.removed, added && s.added),
                            )
                            .children(signs[row.change]),
                          columns.map((column, index) =>
                            h.td
                              .key(column.id)
                              .class(
                                css(
                                  s.cell,
                                  web.cell,
                                  removed && s.removed,
                                  removed && web.struck,
                                  added && s.added,
                                ),
                              )
                              .children(
                                index === 0 &&
                                  word !== '' &&
                                  h.span.class(css(a11y.hidden)).children(`${word}: `),
                                row.cells[column.id] ?? '',
                              ),
                          ),
                        );
                    }),
              ),
            ),
        ),
      ),
    );
  },
});

/**
 * Proposed edits to a table, such as an assistant's cleanup: added rows in
 * green with a plus, removed rows struck through in red with a minus, and a
 * spoken "Added" or "Removed" so color is not the only signal. A toggle shows
 * only the changed rows; a row selects with a click, Enter or Space.
 */
export function diffTable<M>(h: Html.H<M>, options: DiffTableOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: DiffTableState.diffTableProps(options),
    onEmit: { SelectionChanged: ({ id }) => options.onRowSelect?.(id) },
  });
}
