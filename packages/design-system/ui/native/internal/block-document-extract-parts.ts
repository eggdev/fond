import { Pressable } from '@effect/ui-native/kit';
import * as BlockDocumentExtractData from '@repo/design-system/ui/block-document-extract-data';
import * as BlockDocumentExtractState from '@repo/design-system/ui/block-document-extract-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function renderNativeInvoicePage(
  h: ThemedH<typeof BlockDocumentExtractState.BlockDocumentExtractMessage.Type>,
  has: (key: string) => boolean,
  active: string,
  zoom: number,
) {
  const { theme } = h.reads;
  const scale = zoom / 169;
  const base = Math.round(12 * scale);
  const textStyle = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: base,
    lineHeight: Math.round(base * 1.5),
    color: theme.fg,
  };
  const mutedStyle = { ...textStyle, color: theme.fgMuted };

  const src = (key: string, label: string) =>
    Pressable(h, {
      onPress: has(key)
        ? BlockDocumentExtractState.BlockDocumentExtractMessage.Pointed({ key })
        : undefined,
      props: { disabled: !has(key), pressedStyle: { opacity: 0.7 } },
    })
      .key(`src-${key}`)
      .style({
        borderRadius: 3,
        backgroundColor: active === key && has(key) ? theme.press : 'transparent',
        paddingHorizontal: 2,
      })
      .children(
        h.text
          .style({
            ...textStyle,
            textDecorationLine: has(key) ? 'underline' : 'none',
          })
          .children(label),
      );

  return h.view
    .style({
      padding: 16,
      borderRadius: 8,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      gap: 12,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
        .children(
          src('supplier', 'Brackenwood Medical Supply Co.'),
          h.text.style({ ...textStyle, fontSize: base + 6, fontWeight: '600' }).children('Invoice'),
        ),
      h.view
        .style({ flexDirection: 'row', justifyContent: 'space-between', gap: 12 })
        .children(
          h.view
            .style({ flex: 1 })
            .children(
              h.text.style(mutedStyle).children('From'),
              h.text.style(textStyle).children('Brackenwood Medical Supply Co.'),
              h.text.style(textStyle).children('Unit 4, Tannery Yard'),
            ),
          h.view
            .style({ flex: 1 })
            .children(
              h.text.style(mutedStyle).children('Bill to'),
              src('bill_to', 'Fernhill Clinics Ltd'),
              h.text.style(textStyle).children('14 Harbour Street, Portwell'),
            ),
        ),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
        .children(
          h.view.children(
            h.text.style(mutedStyle).children('Invoice no.'),
            src('invoice_number', 'BW-2291'),
          ),
          h.view.children(
            h.text.style(mutedStyle).children('Issued'),
            src('issue_date', '14 October 2026'),
          ),
          h.view.children(
            h.text.style(mutedStyle).children('Due'),
            src('due_date', '13 November 2026'),
          ),
          h.view.children(
            h.text.style(mutedStyle).children('Your order'),
            src('po_number', 'FH-PO-0387'),
          ),
        ),
      h.view
        .style({
          borderWidth: 0,
          borderTopWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          paddingTop: 8,
          gap: 6,
        })
        .children(
          ...BlockDocumentExtractData.EXTRACT_INVOICE_ROWS.map(([id, item, qty, , amount]) =>
            h.view
              .key(`row-${id}`)
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              })
              .children(
                h.view.style({ flex: 1 }).children(src(`${id}_description`, item)),
                src(`${id}_quantity`, qty),
                src(`${id}_amount`, amount),
              ),
          ),
        ),
      h.view
        .style({ alignItems: 'flex-end', gap: 4 })
        .children(
          h.view
            .style({ flexDirection: 'row', gap: 12 })
            .children(h.text.style(mutedStyle).children('Subtotal'), src('subtotal', '$632.00')),
          h.view
            .style({ flexDirection: 'row', gap: 12 })
            .children(h.text.style(mutedStyle).children('Tax at 8%'), src('tax', '$50.56')),
          h.view
            .style({ flexDirection: 'row', gap: 12 })
            .children(
              h.text.style({ ...textStyle, fontWeight: '600' }).children('Total due'),
              src('total', '$682.56'),
            ),
        ),
    );
}
