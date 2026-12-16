import * as GalleryTable from '@repo/application/ui/gallery-table';
import * as NativeTable from '@repo/design-system/ui/native/table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryTable<M>(h: ThemedH<M>) {
  return {
    table: () =>
      NativeTable.table(h).children(
        NativeTable.tableCaption(h).children('A list of recent invoices.'),
        NativeTable.tableHeader(h).children(
          NativeTable.tableRow(h).children(
            GalleryTable.invoiceColumns.map((label) =>
              NativeTable.tableHead(h).key(label).children(label),
            ),
          ),
        ),
        NativeTable.tableBody(h).children(
          GalleryTable.galleryInvoices.map((values) =>
            NativeTable.tableRow(h)
              .key(values[0])
              .children(
                values.map((value, i) =>
                  NativeTable.tableCell(h)
                    .style(i === 0 ? { fontWeight: '500' } : {})
                    .key(String(i))
                    .children(value),
                ),
              ),
          ),
        ),
        NativeTable.tableFooter(h).children(
          NativeTable.tableRow(h).children(
            NativeTable.tableCell(h, { colSpan: 3 }).children('Total'),
            NativeTable.tableCell(h).children('$750.00'),
          ),
        ),
      ),
  };
}
