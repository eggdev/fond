import * as AicssDataTableOptions from '@repo/design-system/ui/aicss-data-table-options';
import type { AiCssDataTableOptions } from '@repo/design-system/ui/aicss-data-table-options';
import { aicssDataTable } from '@repo/design-system/ui/native/styles/aicss-data-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The model price grid: a header row, then a row per model, with figures aligned to the end. */
export const aiCssDataTable = <M>(h: ThemedH<M>, options: AiCssDataTableOptions = {}) => {
  const s = aicssDataTable(h.reads.theme);
  const rows = options.rows ?? AicssDataTableOptions.aicssDataTableRows;
  const root = h.view.style(s.root.view);
  return (
    options.className === undefined ? root : root.prop('className', options.className)
  ).children(
    h.view.style(s.header.view).children(
      AicssDataTableOptions.aicssDataTableColumns.map((column) =>
        h.view
          .key(column.label)
          .style({ ...s.cell.view, ...(column.align === 'end' && s.cellEnd.view) })
          .children(h.text.style(s.headText.text).prop('numberOfLines', 1).children(column.label)),
      ),
    ),
    h.view.style(s.body.view).children(
      rows.length === 0 &&
        h.view
          .key('empty')
          .style({ ...s.row.view, ...s.cell.view, justifyContent: 'center' })
          .children(h.text.style(s.cellText.text).children('No rows to display.')),
      rows.map((row, index) => {
        const brand = AicssDataTableOptions.aicssBrandOf(row.model);
        const figure = (value: string) =>
          h.view
            .style({ ...s.cell.view, ...s.cellEnd.view })
            .children(h.text.style(s.cellText.text).children(value));
        return h.view
          .key(row.model)
          .style({ ...s.row.view, ...(index < rows.length - 1 && s.rowDivider.view) })
          .children(
            h.view
              .style(s.cell.view)
              .children(
                h.view
                  .style(s.model.view)
                  .children(
                    h.view
                      .style({ ...s.tile.view, backgroundColor: brand.fill })
                      .children(h.text.style(s.tileMark.text).children(brand.mark)),
                    h.text.style(s.cellText.text).prop('numberOfLines', 1).children(row.model),
                  ),
              ),
            figure(row.context),
            figure(row.price),
          );
      }),
    ),
  );
};
