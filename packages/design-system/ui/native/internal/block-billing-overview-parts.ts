import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockApiKeysCopy from '@repo/design-system/ui/block-api-keys-copy';
import * as BlockBillingOverviewData from '@repo/design-system/ui/block-billing-overview-data';
import type {
  Invoice,
  Meter,
  UsageState,
} from '@repo/design-system/ui/block-billing-overview-data';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { cardArtSurface } from '@repo/design-system/ui/native/internal/block-billing-card-art';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockBillingLists } from '@repo/design-system/ui/native/styles/block-billing-lists';
import { blockBillingOverview } from '@repo/design-system/ui/native/styles/block-billing-overview';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleCheck, Copy, TriangleAlert } from 'lucide';

/** The payment card: a gradient with the brand, the last four digits, the holder and the expiry. */
export const cardArt = <M>(
  h: ThemedH<M>,
  card: {
    readonly label: string;
    readonly last4: string;
    readonly holder: string;
    readonly expiry: string;
  },
) => {
  const s = blockBillingOverview(h.reads.theme);
  const ink = { color: nativeColor(BlockBillingOverviewData.CARD_ART.ink) };
  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'image')
    .prop('accessibilityLabel', card.label)
    .style(s.cardArt.view)
    .children(
      cardArtSurface('billing'),
      h.view
        .style(s.artTop.view)
        .children(
          h.text.style({ ...s.artBrand.text, ...ink }).children('Fernhill billing'),
          h.text.style({ ...s.artNetwork.text, ...ink }).children('Visa'),
        ),
      h.text
        .style({ ...s.artNumber.text, ...ink, letterSpacing: 1.6, fontVariant: ['tabular-nums'] })
        .children(`•••• ${card.last4}`),
      h.view
        .style(s.artBottom.view)
        .children(
          h.text.style({ ...s.artBottom.text, ...ink }).children(card.holder),
          h.text
            .style({ ...s.artBottom.text, ...ink, fontVariant: ['tabular-nums'] })
            .children(card.expiry),
        ),
    );
};

const LIMIT_TEXT: Readonly<globalThis.Record<Exclude<UsageState, 'ok'>, string>> = {
  near: 'Near the limit',
  over: 'Over the limit',
};

/** One usage meter: the label, the figures, a filled track and a pill when it nears or passes the limit. */
export const meterRow = <M>(
  h: ThemedH<M>,
  meter: Meter & { readonly pct: number; readonly state: UsageState },
) => {
  const l = blockBillingLists(h.reads.theme);
  return h.view
    .key(meter.id)
    .style(l.meter.view)
    .children(
      h.view
        .style(l.meterTop.view)
        .children(
          h.text
            .prop('nativeID', `billing-${meter.id}`)
            .style(l.meterLabel.text)
            .children(meter.label),
          h.text
            .style({ ...l.meterFigures.text, fontVariant: ['tabular-nums'] })
            .children(
              h.text
                .style({ ...l.meterFigures.text, ...l.meterUsed.text })
                .children(meter.usedText),
              ` of ${meter.limitText}`,
            ),
        ),
      h.view
        .prop('accessible', true)
        .prop('accessibilityRole', 'progressbar')
        .prop('accessibilityLabel', `${meter.label}: ${meter.usedText} of ${meter.limitText}`)
        .prop('accessibilityValue', { min: 0, max: 100, now: Math.round(meter.pct) })
        .style(l.track.view)
        .children(
          h.view.style({
            ...l.fill.view,
            width: `${meter.pct}%`,
            backgroundColor: nativeColor(BlockBillingOverviewData.METER_FILL[meter.id]),
          }),
        ),
      meter.state !== 'ok' &&
        h.view
          .style({
            ...l.limit.view,
            backgroundColor: nativeColor(BlockBillingOverviewData.LIMIT_PILL.bg),
          })
          .children(
            icon(h, {
              icon: TriangleAlert,
              size: 12,
              color: nativeColor(BlockBillingOverviewData.LIMIT_PILL.ink),
            }),
            h.text
              .style({
                ...l.limit.text,
                color: nativeColor(BlockBillingOverviewData.LIMIT_PILL.ink),
              })
              .children(LIMIT_TEXT[meter.state]),
          ),
    );
};

/** The receipt of an invoice as plain text, the same the web downloads. */
const receiptText = (inv: Invoice): string =>
  `Invoice ${inv.date}\n${inv.plan}\nAmount ${BlockBillingOverviewData.usd0(inv.amount)}\nStatus Paid\n`;

/** An icon button that copies a receipt: native has no file download, so the text goes to the clipboard. */
const ReceiptCopier = Native.component({
  ...BlockApiKeysCopy.apiKeyCopySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockApiKeysCopy.apiKeyCopyState,
  view: (h, model) => {
    const l = blockBillingLists(h.reads.theme);
    const view = BlockApiKeysCopy.apiKeyCopyView(model, h.props.label);
    return Pressable(h, {
      onPress: CopyState.CopyMessage.Pressed(),
      props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', view.name)
      .style(l.download.view)
      .children(
        icon(h, {
          icon: view.copied ? Check : Copy,
          size: 16,
          color: view.copied ? h.reads.theme.successFg : h.reads.theme.fgMuted,
        }),
      );
  },
});

/** One invoice: its date, the amount, a Paid mark and a button that copies the receipt. */
export const invoiceRow = <M>(h: ThemedH<M>, inv: Invoice) => {
  const l = blockBillingLists(h.reads.theme);
  return h.view
    .key(inv.id)
    .style(l.invoice.view)
    .children(
      h.view
        .style(l.invoiceCopy.view)
        .children(
          h.text
            .prop('accessibilityLabel', `${inv.date}, ${inv.plan}`)
            .style(l.invoiceDate.text)
            .children(inv.date),
        ),
      h.text.style(l.invoiceAmount.text).children(
        rollingNumber(h, {
          key: `invoice-amount-${inv.id}`,
          text: BlockBillingOverviewData.usd0(inv.amount),
        }),
      ),
      h.view
        .style(l.paid.view)
        .children(
          icon(h, { icon: CircleCheck, size: 14, color: h.reads.theme.successFg }),
          h.text.style(l.paid.text).children('Paid'),
        ),
      ReceiptCopier(h, {
        key: `invoice-copy-${inv.id}`,
        props: { value: receiptText(inv), label: `Copy invoice for ${inv.date}` },
      }),
    );
};
