import * as BlockInvoiceStudioData from '@repo/design-system/ui/block-invoice-studio-data';
import type { InvoiceLine } from '@repo/design-system/ui/block-invoice-studio-data';
import type { BlockInvoiceStudioOptions } from '@repo/design-system/ui/block-invoice-studio-options';
import * as BlockInvoiceStudioState from '@repo/design-system/ui/block-invoice-studio-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockInvoiceStudioWeb as web } from '@repo/design-system/ui/web/internal/block-invoice-studio.stylex';
import { label as uiLabel } from '@repo/design-system/ui/web/label';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { textarea } from '@repo/design-system/ui/web/textarea';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, Plus, Trash2 } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockInvoiceStudioState.blockInvoiceStudioSpec).make({
  ...BlockInvoiceStudioState.blockInvoiceStudioState,
  view: (h, model) => {
    const { dirty, subtotal, tax, total } = BlockInvoiceStudioState.blockInvoiceStudioView(model);

    const field = (
      line: InvoiceLine,
      index: number,
      key: 'desc' | 'qty' | 'rate',
      label: string,
      fieldStyle: stylex.StyleXStyles,
    ) =>
      input(h, { className: css(web.fieldTransparent, fieldStyle) })
        .attr('aria-label', `${label}, line ${index + 1}`)
        .attr('autocomplete', 'off')
        .attr('inputmode', key === 'desc' ? undefined : 'decimal')
        .value(line[key])
        .on('input', ({ value }: { readonly value: string }) =>
          BlockInvoiceStudioState.BlockInvoiceStudioMessage.EditedLine({
            id: line.id,
            field: key,
            value,
          }),
        );

    const address = (label: string, name: string, line: string) =>
      h.div
        .class(css(web.addressCol))
        .children(
          h.span.class(css(web.addressLabel)).children(label),
          h.span.class(css(web.addressName)).children(name),
          h.span.class(css(web.addressLine)).children(line),
        );

    return h.section
      .attr('role', 'region')
      .attr('aria-label', 'Invoice studio')
      .class(css(blockChrome.card))
      .children(
        h.div
          .class(css(web.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2.class(css(blockChrome.title)).children('Fernhill'),
                h.p.class(css(blockChrome.subtitle)).children('Invoice FH-2026-118'),
              ),
            h.dl
              .class(css(web.datesGrid))
              .children(
                h.dt.class(css(web.dateLabel)).children('Issued'),
                h.dd.class(css(web.dateValue)).children('Nov 3, 2026'),
                h.dt.class(css(web.dateLabel)).children('Due'),
                h.dd.class(css(web.dateValue)).children('Dec 3, 2026'),
              ),
          ),
        h.div.class(css(web.body)).children(
          h.div
            .class(css(web.topRow))
            .children(
              h.h3.class(css(web.invoiceHeading)).children('Invoice'),
              h.div
                .class(css(web.addresses))
                .children(
                  address('From', 'Fernhill Scheduling', '18 Tanner Row, Leeds'),
                  address('Bill to', 'Harbour Street Physio', '4 Quayside, Whitby'),
                ),
            ),
          h.div.class(css(web.linesSection)).children(
            h.div
              .class(css(web.tableHead))
              .attr('aria-hidden', 'true')
              .children(
                h.span.class(css(web.headCell, web.colWork)).children('Work'),
                h.span.class(css(web.headCell, web.colQty)).children('Qty'),
                h.span.class(css(web.headCell, web.colRate)).children('Rate'),
                h.span.class(css(web.headCell, web.colAmount)).children('Amount'),
                h.span.class(css(web.colRemove)),
              ),
            h.ul.class(css(web.lineList)).children(
              model.lines.map((line, i) =>
                h.li
                  .key(`line-${line.id}`)
                  .class(css(web.lineRow))
                  .children(
                    field(line, i, 'desc', 'Description', web.fieldDesc),
                    field(line, i, 'qty', 'Quantity', web.fieldQty),
                    h.span
                      .class(css(web.rateWrap))
                      .children(
                        h.span.attr('aria-hidden', 'true').children('$'),
                        field(line, i, 'rate', 'Rate', web.fieldRate),
                      ),
                    h.span
                      .class(css(web.lineAmount))
                      .attr('aria-label', `Amount, line ${i + 1}`)
                      .children(
                        rollingNumber(h, {
                          key: `line-amount-${line.id}`,
                          text: BlockInvoiceStudioData.formatMoney(
                            BlockInvoiceStudioData.lineCents(line),
                          ),
                        }),
                      ),
                    button(h, {
                      variant: 'ghost',
                      size: 'icon-sm',
                      onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.RemovedLine({
                        id: line.id,
                      }),
                    })
                      .attr('aria-label', `Remove line ${i + 1}`)
                      .children(icon(h, { icon: Trash2, size: 14 })),
                  ),
              ),
            ),
            button(h, {
              variant: 'ghost',
              className: css(web.addLineBtn),
              onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.AddedLine(),
            }).children(icon(h, { icon: Plus, size: 14 }), 'Add line item'),
          ),
          h.div.class(css(web.summaryRow)).children(
            h.div.class(css(web.noteCol)).children(
              uiLabel(h, {
                htmlFor: 'invoice-studio-note',
                className: css(web.noteLabel),
              }).children('Note to the clinic'),
              textarea(h, { className: css(web.noteInput) })
                .attr('id', 'invoice-studio-note')
                .value(model.note)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockInvoiceStudioState.BlockInvoiceStudioMessage.EditedNote({ value }),
                ),
            ),
            h.dl.class(css(web.totalsList)).children(
              h.div.class(css(web.totalsRow)).children(
                h.dt.class(css(web.totalsLabel)).children('Subtotal'),
                h.dd.class(css(web.totalsValue)).children(
                  rollingNumber(h, {
                    key: 'subtotal',
                    text: BlockInvoiceStudioData.formatMoney(subtotal),
                  }),
                ),
              ),
              h.div.class(css(web.taxRow)).children(
                h.dt.class(css(web.totalsLabel)).children('Tax'),
                h.dd.class(css(web.taxControls)).children(
                  h.div
                    .attr('role', 'radiogroup')
                    .attr('aria-label', 'Tax rate')
                    .class(css(web.taxGroup))
                    .children(
                      BlockInvoiceStudioData.TAX_RATES.map((rate) => {
                        const on = rate === model.taxRate;
                        return h.button
                          .key(`tax-${rate}`)
                          .attr('type', 'button')
                          .attr('role', 'radio')
                          .attr('aria-checked', on ? 'true' : 'false')
                          .class(css(web.taxPill, on && web.taxPillActive))
                          .on(
                            'click',
                            BlockInvoiceStudioState.BlockInvoiceStudioMessage.PickedTax({ rate }),
                          )
                          .children(BlockInvoiceStudioData.formatPct(rate));
                      }),
                    ),
                  h.span.class(css(web.taxAmount)).children(
                    rollingNumber(h, {
                      key: 'tax',
                      text: BlockInvoiceStudioData.formatMoney(tax),
                    }),
                  ),
                ),
              ),
              h.div.class(css(web.totalDueRow)).children(
                h.dt.class(css(web.totalDueLabel)).children('Total due'),
                h.dd
                  .class(css(web.totalDueValue))
                  .attr('aria-live', 'polite')
                  .children(
                    rollingNumber(h, {
                      key: 'total',
                      text: BlockInvoiceStudioData.formatMoney(total),
                    }),
                  ),
              ),
            ),
          ),
        ),
        h.div.class(css(web.footer)).children(
          h.p
            .class(css(web.statusText))
            .attr('role', 'status')
            .children(
              dirty ? '' : icon(h, { icon: Check, size: 14 }),
              dirty ? 'Unsaved changes' : 'All changes saved',
            ),
          h.div.class(css(web.footerActions)).children(
            button(h, {
              variant: 'ghost',
              disabled: !dirty,
              onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.Discarded(),
            }).children('Discard changes'),
            button(h, {
              disabled: !dirty,
              onPress: BlockInvoiceStudioState.BlockInvoiceStudioMessage.Saved(),
            }).children('Save draft'),
          ),
        ),
      );
  },
});

export function blockInvoiceStudio<M>(h: Html.H<M>, options: BlockInvoiceStudioOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
