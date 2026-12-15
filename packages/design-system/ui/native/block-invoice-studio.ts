import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockInvoiceStudioData from '@repo/design-system/ui/block-invoice-studio-data';
import type { InvoiceLine } from '@repo/design-system/ui/block-invoice-studio-data';
import type { BlockInvoiceStudioOptions } from '@repo/design-system/ui/block-invoice-studio-options';
import * as BlockInvoiceStudioState from '@repo/design-system/ui/block-invoice-studio-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { textarea } from '@repo/design-system/ui/native/textarea';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Plus, Trash2 } from 'lucide';

const Control = Native.component({
  ...BlockInvoiceStudioState.blockInvoiceStudioSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockInvoiceStudioState.blockInvoiceStudioState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { dirty, subtotal, tax, total } = BlockInvoiceStudioState.blockInvoiceStudioView(model);

    const field = (
      line: InvoiceLine,
      index: number,
      key: 'desc' | 'qty' | 'rate',
      label: string,
      widthStyle: globalThis.Record<string, number | string>,
    ) =>
      input(h, {})
        .prop('accessibilityLabel', `${label}, line ${index + 1}`)
        .prop('keyboardType', key === 'desc' ? 'default' : 'decimal-pad')
        .value(line[key])
        .style({
          backgroundColor: theme.surface,
          borderColor: 'transparent',
          height: sp * 9,
          paddingHorizontal: sp * 2,
          ...widthStyle,
        })
        .on('input', ({ value }) =>
          BlockInvoiceStudioState.BlockInvoiceStudioMessage.EditedLine({
            id: line.id,
            field: key,
            value,
          }),
        );

    const address = (label: string, name: string, line: string) =>
      h.view.style({ flexDirection: 'column', gap: 2 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 12,
            color: theme.fgMuted,
          })
          .children(label),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            fontWeight: '500',
            color: theme.fg,
          })
          .children(name),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            color: theme.fgMuted,
          })
          .children(line),
      );

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Invoice studio')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text.style(chrome.title.text).children('Fernhill'),
                h.text.style(chrome.subtitle.text).children('Invoice FH-2026-118'),
              ),
            h.view.style({ flexDirection: 'column', alignItems: 'flex-end', gap: 2 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 13,
                  color: theme.fg,
                })
                .children('Issued: Nov 3, 2026'),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 13,
                  color: theme.fg,
                })
                .children('Due: Dec 3, 2026'),
            ),
          ),
        h.view.style({ paddingHorizontal: sp * 5, paddingVertical: sp * 6, gap: sp * 6 }).children(
          h.view
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: sp * 4,
            })
            .children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 32,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children('Invoice'),
              h.view
                .style({ flexDirection: 'row', gap: sp * 6 })
                .children(
                  address('From', 'Fernhill Scheduling', '18 Tanner Row, Leeds'),
                  address('Bill to', 'Harbour Street Physio', '4 Quayside, Whitby'),
                ),
            ),
          h.view
            .style({
              borderTopWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
            })
            .children(
              ...model.lines.map((line, i) =>
                h.view
                  .key(`line-${line.id}`)
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: sp * 2,
                    paddingVertical: sp * 2,
                    borderBottomWidth: 1,
                    borderStyle: 'solid',
                    borderColor: theme.line,
                  })
                  .children(
                    field(line, i, 'desc', 'Description', { flex: 1 }),
                    field(line, i, 'qty', 'Quantity', { width: 52, textAlign: 'right' }),
                    field(line, i, 'rate', 'Rate', { width: 64, textAlign: 'right' }),
                    h.view.style({ width: 72, alignItems: 'flex-end' }).children(
                      rollingNumber(h, {
                        key: `line-amount-${line.id}`,
                        text: BlockInvoiceStudioData.formatMoney(
                          BlockInvoiceStudioData.lineCents(line),
                        ),
                      }).style({ fontSize: 13, fontWeight: '500', color: theme.fg }),
                    ),
                    button(h, {
                      variant: 'ghost',
                      size: 'icon-sm',
                      onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.RemovedLine({
                        id: line.id,
                      }),
                    })
                      .prop('accessibilityLabel', `Remove line ${i + 1}`)
                      .children(icon(h, { icon: Trash2, size: 14, color: theme.fgMuted })),
                  ),
              ),
              button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.AddedLine(),
              }).children(icon(h, { icon: Plus, size: 14, color: theme.fg }), 'Add line item'),
            ),
          h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 13,
                color: theme.fgMuted,
              })
              .children('Note to the clinic'),
            textarea(h, {})
              .prop('accessibilityLabel', 'Note to the clinic')
              .value(model.note)
              .style({
                height: 76,
                backgroundColor: theme.surface,
                borderColor: 'transparent',
              })
              .on('input', ({ value }) =>
                BlockInvoiceStudioState.BlockInvoiceStudioMessage.EditedNote({ value }),
              ),
          ),
          h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fgMuted,
                  })
                  .children('Subtotal'),
                rollingNumber(h, {
                  key: 'subtotal',
                  text: BlockInvoiceStudioData.formatMoney(subtotal),
                }).style({ fontSize: 14, color: theme.fg }),
              ),
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fgMuted,
                  })
                  .children('Tax'),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
                  ...BlockInvoiceStudioData.TAX_RATES.map((rate) => {
                    const on = rate === model.taxRate;
                    return Pressable(h, {
                      onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.PickedTax({
                        rate,
                      }),
                    })
                      .style({
                        height: sp * 8,
                        minWidth: sp * 11,
                        paddingHorizontal: sp * 2.5,
                        borderRadius: NativeTokens.nativeMetrics.radiusPill,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? theme.press : 'transparent',
                      })
                      .key(`tax-${rate}`)
                      .prop(
                        'accessibilityLabel',
                        `Tax rate ${BlockInvoiceStudioData.formatPct(rate)}`,
                      )
                      .prop('accessibilityState', { selected: on })
                      .children(
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: 13,
                            color: on ? theme.fg : theme.fgMuted,
                          })
                          .children(BlockInvoiceStudioData.formatPct(rate)),
                      );
                  }),
                  rollingNumber(h, {
                    key: 'tax',
                    text: BlockInvoiceStudioData.formatMoney(tax),
                  }).style({ fontSize: 14, color: theme.fg }),
                ),
              ),
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: sp * 3,
                borderTopWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children('Total due'),
                rollingNumber(h, {
                  key: 'total',
                  text: BlockInvoiceStudioData.formatMoney(total),
                }).style({ fontSize: 22, fontWeight: '600', color: theme.fg }),
              ),
          ),
        ),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              !dirty && icon(h, { icon: Check, size: 14, color: theme.successFg }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 13,
                  color: theme.fgMuted,
                })
                .children(dirty ? 'Unsaved changes' : 'All changes saved'),
            ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              button(h, {
                variant: 'ghost',
                size: 'sm',
                disabled: !dirty,
                onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.Discarded(),
              })
                .prop('accessibilityLabel', 'Discard changes')
                .children('Discard changes'),
              button(h, {
                size: 'sm',
                disabled: !dirty,
                onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.Saved(),
              })
                .prop('accessibilityLabel', 'Save draft')
                .children('Save draft'),
            ),
          ),
      );
  },
});

export function blockInvoiceStudio<M>(h: ThemedH<M>, options: BlockInvoiceStudioOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
