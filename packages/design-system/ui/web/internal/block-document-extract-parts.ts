import * as BlockDocumentExtractData from '@repo/design-system/ui/block-document-extract-data';
import * as BlockDocumentExtractState from '@repo/design-system/ui/block-document-extract-state';
import { blockDocumentExtractWeb as web } from '@repo/design-system/ui/web/internal/block-document-extract.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

/** Scrolls the page panel so the value a field came from is in view. */
export const ScrollToSource = Mount.make(
  'DocumentExtractScroll',
  { args: { target: Schema.String, nonce: Schema.Number } },
  (node: unknown, args) =>
    Effect.sync(() => {
      if (!(node instanceof HTMLElement) || args.target === '') {
        return Component.noop;
      }
      requestAnimationFrame(() => {
        const el = node.querySelector<HTMLElement>(`[data-source="${args.target}"]`);
        if (el === null) {
          return;
        }
        const box = node.getBoundingClientRect();
        const at = el.getBoundingClientRect();
        if (at.top >= box.top + 8 && at.bottom <= box.bottom - 8) {
          return;
        }
        node.scrollTo({
          top: node.scrollTop + (at.top - box.top) - box.height / 2 + at.height / 2,
          behavior: 'smooth',
        });
      });
      return Component.noop;
    }),
);

/** Moves focus to one field's input, as Review asks. */
export const FocusField = Mount.make(
  'DocumentExtractFocus',
  { args: { target: Schema.String, nonce: Schema.Number } },
  (node: unknown, args) =>
    Effect.sync(() => {
      if (!(node instanceof HTMLElement) || args.target === '') {
        return Component.noop;
      }
      requestAnimationFrame(() =>
        node.querySelector<HTMLInputElement>(`[data-field="${args.target}"] input`)?.focus(),
      );
      return Component.noop;
    }),
);

export function renderInvoicePage(
  h: Html.H<typeof BlockDocumentExtractState.BlockDocumentExtractMessage.Type>,
  has: (key: string) => boolean,
  active: string,
) {
  const src = (key: string, text: string) =>
    h.span
      .key(`src-${key}`)
      .attr('data-source', key)
      .class(
        css(web.srcSpan, has(key) && web.srcReady, active === key && has(key) && web.srcActive),
      )
      .on('click', () => {
        let msg: typeof BlockDocumentExtractState.BlockDocumentExtractMessage.Type | undefined;
        if (has(key)) {
          msg = BlockDocumentExtractState.BlockDocumentExtractMessage.Pointed({ key });
        }
        return msg;
      })
      .children(text);

  return h.div
    .class(css(web.page))
    .children(
      h.div
        .class(css(web.pageTop))
        .children(
          h.div
            .class(css(web.pageBrand))
            .children(
              h.span.attr('aria-hidden', 'true').class(css(web.pageMark)).children('ψ'),
              h.span
                .class(css(web.pageSupplier))
                .children(src('supplier', 'Brackenwood Medical Supply Co.')),
            ),
          h.span.class(css(web.pageHeading)).children('Invoice'),
        ),
      h.div
        .class(css(web.pageAddresses))
        .children(
          h.div.children(
            h.p.class(css(web.pageMuted)).children('From'),
            h.p.class(css(web.pageP)).children('Brackenwood Medical Supply Co.'),
            h.p.class(css(web.pageP)).children('Unit 4, Tannery Yard'),
            h.p.class(css(web.pageP)).children('Ashby Vale, AV3 9QL'),
          ),
          h.div.children(
            h.p.class(css(web.pageMuted)).children('Bill to'),
            h.p.class(css(web.pageP)).children(src('bill_to', 'Fernhill Clinics Ltd')),
            h.p.class(css(web.pageP)).children('Accounts, Harbour Street clinic'),
            h.p.class(css(web.pageP)).children('14 Harbour Street, Portwell'),
          ),
        ),
      h.div
        .class(css(web.pageMeta))
        .children(
          h.div.children(
            h.p.class(css(web.pageMuted)).children('Invoice no.'),
            h.p.class(css(web.pageP)).children(src('invoice_number', 'BW-2291')),
          ),
          h.div.children(
            h.p.class(css(web.pageMuted)).children('Issued'),
            h.p.class(css(web.pageP)).children(src('issue_date', '14 October 2026')),
          ),
          h.div.children(
            h.p.class(css(web.pageMuted)).children('Due'),
            h.p.class(css(web.pageP)).children(src('due_date', '13 November 2026')),
          ),
          h.div.children(
            h.p.class(css(web.pageMuted)).children('Your order'),
            h.p.class(css(web.pageP)).children(src('po_number', 'FH-PO-0387')),
          ),
        ),
      h.table
        .class(css(web.pageTable))
        .children(
          h.thead.children(
            h.tr.children(
              h.th.class(css(web.pageTh)).children('Item'),
              h.th.class(css(web.pageTh)).children('Qty'),
              h.th.class(css(web.pageTh)).children('Unit price'),
              h.th.class(css(web.pageTh, web.pageThRight)).children('Amount'),
            ),
          ),
          h.tbody.children(
            ...BlockDocumentExtractData.EXTRACT_INVOICE_ROWS.map(([id, item, qty, unit, amount]) =>
              h.tr
                .key(`row-${id}`)
                .children(
                  h.td.class(css(web.pageTd)).children(src(`${id}_description`, item)),
                  h.td.class(css(web.pageTd)).children(src(`${id}_quantity`, qty)),
                  h.td.class(css(web.pageTd)).children(unit),
                  h.td
                    .class(css(web.pageTd, web.pageTdRight))
                    .children(src(`${id}_amount`, amount)),
                ),
            ),
          ),
        ),
      h.div
        .class(css(web.pageTotals))
        .children(
          h.p
            .class(css(web.pageTotalLine))
            .children(
              h.span.class(css(web.pageMuted)).children('Subtotal'),
              src('subtotal', '$632.00'),
            ),
          h.p
            .class(css(web.pageTotalLine))
            .children(h.span.class(css(web.pageMuted)).children('Tax at 8%'), src('tax', '$50.56')),
          h.p.class(css(web.pageTotalFinal)).children('Total due', src('total', '$682.56')),
        ),
      h.p
        .class(css(web.pageFoot))
        .children(
          'Payment within 30 days by bank transfer. Please quote the invoice number. Questions go to accounts at Brackenwood, Monday to Friday.',
        ),
    );
}
