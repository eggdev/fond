import * as AicssDataTableOptions from '@repo/design-system/ui/aicss-data-table-options';
import type { AiCssDataTableOptions } from '@repo/design-system/ui/aicss-data-table-options';
import { aicssDataTable } from '@repo/design-system/ui/styles/aicss-data-table';
import { aicssDataTableWeb } from '@repo/design-system/ui/web/internal/aicss-data-table.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/** The model price grid: a header row, then a row per model, with figures aligned to the end. */
export const aiCssDataTable = <M>(h: Html.H<M>, options: AiCssDataTableOptions = {}) => {
  const rows = options.rows ?? AicssDataTableOptions.aicssDataTableRows;
  return h.div
    .attr('role', 'table')
    .class(cls(aicssDataTable.root), options.className)
    .children(
      h.div
        .attr('role', 'row')
        .class(cls(aicssDataTable.header))
        .children(
          AicssDataTableOptions.aicssDataTableColumns.map((column) =>
            h.div
              .key(column.label)
              .attr('role', 'columnheader')
              .class(cls(aicssDataTable.cell, column.align === 'end' && aicssDataTable.cellEnd))
              .children(
                h.span
                  .class(cls(aicssDataTable.headText, aicssDataTableWeb.text))
                  .children(column.label),
              ),
          ),
        ),
      h.div.class(cls(aicssDataTable.body)).children(
        rows.length === 0 &&
          h.div
            .key('empty')
            .attr('role', 'row')
            .class(cls(aicssDataTable.row))
            .children(
              h.div
                .attr('role', 'cell')
                .class(cls(aicssDataTable.cell))
                .style({ justifyContent: 'center' })
                .children(
                  h.span
                    .class(cls(aicssDataTable.cellText, aicssDataTableWeb.text))
                    .children('No rows to display.'),
                ),
            ),
        rows.map((row, index) => {
          const brand = AicssDataTableOptions.aicssBrandOf(row.model);
          const figure = (value: string) =>
            h.div
              .attr('role', 'cell')
              .class(cls(aicssDataTable.cell, aicssDataTable.cellEnd))
              .children(
                h.span
                  .class(cls(aicssDataTable.cellText, aicssDataTableWeb.figures))
                  .children(value),
              );
          return h.div
            .key(row.model)
            .attr('role', 'row')
            .class(cls(aicssDataTable.row, index < rows.length - 1 && aicssDataTable.rowDivider))
            .children(
              h.div
                .attr('role', 'cell')
                .class(cls(aicssDataTable.cell))
                .children(
                  h.span.class(cls(aicssDataTable.model)).children(
                    h.span
                      .class(cls(aicssDataTable.tile))
                      .style({ backgroundColor: brand.fill })
                      .attr('aria-hidden', 'true')
                      .children(h.span.class(cls(aicssDataTable.tileMark)).children(brand.mark)),
                    h.span
                      .class(cls(aicssDataTable.cellText, aicssDataTableWeb.text))
                      .children(row.model),
                  ),
                ),
              figure(row.context),
              figure(row.price),
            );
        }),
      ),
    );
};
