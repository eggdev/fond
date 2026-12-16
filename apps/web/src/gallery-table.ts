import * as GalleryTable from '@repo/application/ui/gallery-table';
import * as WebTable from '@repo/design-system/ui/web/table';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({ invoice: { fontWeight: 500 } });
export function galleryTable<M>(h: Html.H<M>) {
  return {
    table: () =>
      WebTable.table(h).children(
        WebTable.tableCaption(h).children('A list of recent invoices.'),
        WebTable.tableHeader(h).children(
          WebTable.tableRow(h).children(
            GalleryTable.invoiceColumns.map((label) =>
              WebTable.tableHead(h).key(label).children(label),
            ),
          ),
        ),
        WebTable.tableBody(h).children(
          GalleryTable.galleryInvoices.map((values) =>
            WebTable.tableRow(h)
              .key(values[0])
              .children(
                values.map((value, i) =>
                  WebTable.tableCell(h, {
                    className: i === 0 ? stylex.props(styles.invoice).className : undefined,
                  })
                    .key(String(i))
                    .children(value),
                ),
              ),
          ),
        ),
        WebTable.tableFooter(h).children(
          WebTable.tableRow(h).children(
            WebTable.tableCell(h, { colSpan: 3 }).children('Total'),
            WebTable.tableCell(h).children('$750.00'),
          ),
        ),
      ),
  };
}
