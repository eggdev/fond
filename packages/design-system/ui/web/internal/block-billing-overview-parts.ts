import * as BlockBillingOverviewData from '@repo/design-system/ui/block-billing-overview-data';
import type {
  Invoice,
  Meter,
  UsageState,
} from '@repo/design-system/ui/block-billing-overview-data';
import { blockBillingLists as l } from '@repo/design-system/ui/styles/block-billing-lists';
import { blockBillingOverview as s } from '@repo/design-system/ui/styles/block-billing-overview';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockBillingOverviewWeb as web } from '@repo/design-system/ui/web/internal/block-billing-overview.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleCheck, Download, TriangleAlert } from 'lucide';

/** The class of a block button: the shared chrome plus the looks it takes. */
export const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
  AgentKit.css(
    blockChrome.button,
    blockChromeWeb.buttonReset,
    blockChromeWeb.interactive,
    blockChromeWeb.nowrap,
    ...looks,
  );

/** The disabled look: dimmed and out of the pointer's reach. */
export const dimmed = (off: boolean): ReadonlyArray<stylex.StyleXStyles> =>
  off ? [blockChrome.disabled, blockChromeWeb.disabled] : [];

/** The payment card: the brand, the last four digits, the holder and the expiry, on a gradient. */
export const cardArt = <M>(
  h: Html.H<M>,
  card: {
    readonly label: string;
    readonly last4: string;
    readonly holder: string;
    readonly expiry: string;
  },
) =>
  h.div
    .attr('role', 'img')
    .attr('aria-label', card.label)
    .class(AgentKit.css(s.cardArt))
    .style({
      backgroundImage: BlockBillingOverviewData.cardGradientCss(),
      color: BlockBillingOverviewData.CARD_ART.ink,
      boxShadow: BlockBillingOverviewData.CARD_ART.shadow,
    })
    .children(
      h.div
        .class(AgentKit.css(s.artTop))
        .children(
          h.span.class(AgentKit.css(s.artBrand)).children('Fernhill billing'),
          h.span.class(AgentKit.css(s.artNetwork)).children('Visa'),
        ),
      h.p.class(AgentKit.css(s.artNumber, web.tabular, web.widest)).children(`•••• ${card.last4}`),
      h.div
        .class(AgentKit.css(s.artBottom))
        .children(
          h.span.children(card.holder),
          h.span.class(AgentKit.css(web.tabular)).children(card.expiry),
        ),
    );

/** A labelled single-line field on the design system's text field. */
export const field = <M>(
  h: Html.H<M>,
  o: {
    readonly id: string;
    readonly label: string;
    readonly value: string;
    readonly invalid: boolean;
    readonly onInput: (value: string) => M | undefined;
    readonly extra?: Readonly<globalThis.Record<string, string>>;
  },
) =>
  h.div.class(AgentKit.css(s.field)).children(
    h.label.attr('for', o.id).class(AgentKit.css(s.fieldLabel)).children(o.label),
    h.input
      .class(stylex.props(textField.field, textField.sm, s.fieldInput).className ?? '')
      .attr('id', o.id)
      .attr('type', 'text')
      .attr('autocomplete', 'off')
      .attr('aria-invalid', o.invalid ? 'true' : undefined)
      .attrs(o.extra ?? {})
      .value(o.value)
      .on('input', ({ value }: { readonly value: string }) => o.onInput(value)),
  );

const LIMIT_TEXT: Readonly<globalThis.Record<Exclude<UsageState, 'ok'>, string>> = {
  near: 'Near the limit',
  over: 'Over the limit',
};

/** One usage meter: the label, the figures, a filled track and a pill when it nears or passes the limit. */
export const meterRow = <M>(
  h: Html.H<M>,
  meter: Meter & { readonly pct: number; readonly state: UsageState },
) =>
  h.div
    .key(meter.id)
    .class(AgentKit.css(l.meter))
    .children(
      h.div
        .class(AgentKit.css(l.meterTop))
        .children(
          h.span
            .attr('id', `billing-${meter.id}`)
            .class(AgentKit.css(l.meterLabel))
            .children(meter.label),
          h.span
            .class(AgentKit.css(l.meterFigures, web.tabular))
            .children(
              h.span.class(AgentKit.css(l.meterUsed)).children(meter.usedText),
              ` of ${meter.limitText}`,
            ),
        ),
      h.div
        .attr('role', 'progressbar')
        .attr('aria-labelledby', `billing-${meter.id}`)
        .attr('aria-valuemin', '0')
        .attr('aria-valuemax', '100')
        .attr('aria-valuenow', String(meter.pct))
        .class(AgentKit.css(l.track))
        .children(
          h.div.class(AgentKit.css(l.fill, web.fill)).style({
            width: `${meter.pct}%`,
            backgroundColor: BlockBillingOverviewData.METER_FILL[meter.id],
          }),
        ),
      meter.state === 'ok'
        ? ''
        : h.div
            .class(AgentKit.css(l.limit))
            .style({
              backgroundColor: BlockBillingOverviewData.LIMIT_PILL.bg,
              color: BlockBillingOverviewData.LIMIT_PILL.ink,
            })
            .children(icon(h, { icon: TriangleAlert, size: 12 }), LIMIT_TEXT[meter.state]),
    );

/** One invoice: its date, the amount, a Paid mark and a download of the receipt as text. */
export const invoiceRow = <M>(h: Html.H<M>, inv: Invoice) => {
  const body = `Invoice ${inv.date}\n${inv.plan}\nAmount ${BlockBillingOverviewData.usd0(inv.amount)}\nStatus Paid\n`;
  return h.li
    .key(inv.id)
    .class(AgentKit.css(l.invoice))
    .children(
      h.div
        .class(AgentKit.css(l.invoiceCopy))
        .children(
          h.p.class(AgentKit.css(l.invoiceDate)).children(inv.date),
          h.p.class(AgentKit.css(blockChromeWeb.srOnly)).children(inv.plan),
        ),
      h.span.class(AgentKit.css(l.invoiceAmount, web.tabular)).children(
        rollingNumber(h, {
          key: `invoice-amount-${inv.id}`,
          text: BlockBillingOverviewData.usd0(inv.amount),
        }),
      ),
      h.span.class(AgentKit.css(l.paid)).children(icon(h, { icon: CircleCheck, size: 14 }), 'Paid'),
      h.a
        .class(AgentKit.css(l.download, web.link, web.linkHover))
        .attr('href', `data:text/plain;charset=utf-8,${encodeURIComponent(body)}`)
        .attr('download', `invoice-${inv.id}.txt`)
        .attr('aria-label', `Download invoice for ${inv.date}`)
        .children(icon(h, { icon: Download, size: 16 })),
    );
};
