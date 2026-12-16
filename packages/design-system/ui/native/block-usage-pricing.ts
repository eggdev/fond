import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockUsagePricingData from '@repo/design-system/ui/block-usage-pricing-data';
import type { BlockUsagePricingOptions } from '@repo/design-system/ui/block-usage-pricing-options';
import * as BlockUsagePricingState from '@repo/design-system/ui/block-usage-pricing-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronRight } from 'lucide';

const Control = Native.component({
  ...BlockUsagePricingState.blockUsagePricingSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockUsagePricingState.blockUsagePricingState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { bookings, quote, spec, planIndex, capPlan, reason } =
      BlockUsagePricingState.blockUsagePricingView(model);
    const lastBooking = BlockUsagePricingData.BOOKING_STOPS.at(-1) ?? 75_000;
    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const line = (key: string, label: string, value: string, mutedValue = false) =>
      h.view
        .key(key)
        .style({
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 12,
        })
        .children(
          h.text.style({ ...mutedText, flexShrink: 1 }).children(label),
          h.text
            .style({
              ...(mutedValue ? mutedText : bodyText),
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
            })
            .children(value),
        );

    const specRow = (label: string, value: string) =>
      h.view
        .key(label)
        .style({
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          paddingVertical: 6,
          gap: 12,
        })
        .children(
          h.text.style(mutedText).children(label),
          h.text
            .style({
              ...bodyText,
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
              textAlign: 'right',
            })
            .children(value),
        );

    const sliderBlock = (
      key: string,
      label: string,
      valueText: string,
      index: number,
      max: number,
      onIndex: (next: number) => typeof BlockUsagePricingState.BlockUsagePricingMessage.Type,
      ticks: ReadonlyArray<string>,
    ) =>
      h.view
        .key(key)
        .style({ gap: 8 })
        .children(
          h.view
            .style({ flexDirection: 'row', justifyContent: 'space-between', gap: 12 })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(label),
              h.text.style({ ...mutedText, fontVariant: ['tabular-nums'] }).children(valueText),
            ),
          slider(h, {
            key: `usage-pricing-${key}`,
            value: [index],
            min: 0,
            max,
            step: 1,
            onValueChange: (values) => {
              const first = values[0];
              return first === undefined ? undefined : onIndex(first);
            },
            attrs: { 'aria-label': label },
          }),
          h.view
            .prop('accessible', false)
            .style({ flexDirection: 'row', justifyContent: 'space-between' })
            .children(ticks.map((tick) => h.text.key(tick).style(smallMuted).children(tick))),
        );

    const periodButton = (yearly: boolean, label: string, note?: string) => {
      const checked = model.yearly === yearly;
      return Pressable(h, {
        onPress: BlockUsagePricingState.BlockUsagePricingMessage.ChangedPeriod({ yearly }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(yearly ? 'yearly' : 'monthly')
        .prop('accessible', true)
        .prop('accessibilityRole', 'radio')
        .prop('accessibilityLabel', note === undefined ? label : `${label} ${note}`)
        .prop('accessibilityState', { checked })
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 16,
          paddingVertical: 8,
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
          backgroundColor: checked ? theme.bg : 'transparent',
        })
        .children(
          h.text
            .style({ ...bodyText, fontWeight: '500', color: checked ? theme.fg : theme.fgMuted })
            .children(label),
          note !== undefined &&
            h.text
              .style({ ...smallMuted, fontWeight: '500', color: theme.successFg })
              .children(note),
        );
    };

    return h.view
      .key('usage-pricing')
      .style(chrome.card.view)
      .children(
        h.view.style({ padding: 20, gap: 20 }).children(
          h.view.style({ gap: 4 }).children(
            h.text
              .prop('accessibilityRole', 'header')
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textTitle,
                lineHeight: 28,
                fontWeight: '600',
                color: theme.fg,
              })
              .children('Find your Fernhill plan'),
            h.text
              .style(mutedText)
              .children(
                'Tell us how big your clinic is. We pick the cheapest plan and show how the price adds up.',
              ),
          ),
          sliderBlock(
            'seats',
            'Practitioners',
            BlockUsagePricingData.plural(model.seats, 'practitioner', 'practitioners'),
            model.seats - 1,
            BlockUsagePricingData.MAX_PRACTITIONERS - 1,
            (i) => BlockUsagePricingState.BlockUsagePricingMessage.ChangedSeats({ value: i + 1 }),
            [
              '1',
              `${capPlan.name} up to ${BlockUsagePricingData.count(capPlan.cap)}`,
              String(BlockUsagePricingData.MAX_PRACTITIONERS),
            ],
          ),
          sliderBlock(
            'bookings',
            'Bookings a month',
            BlockUsagePricingData.count(bookings),
            model.bookingIndex,
            BlockUsagePricingData.BOOKING_STOPS.length - 1,
            (index) => BlockUsagePricingState.BlockUsagePricingMessage.ChangedBookings({ index }),
            [
              BlockUsagePricingData.count(BlockUsagePricingData.BOOKING_STOPS[0]),
              BlockUsagePricingData.count(10_000),
              BlockUsagePricingData.count(lastBooking),
            ],
          ),
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', 'Billing period')
            .style({ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' })
            .children(periodButton(false, 'Monthly'), periodButton(true, 'Yearly', 'Save 20%')),
          h.view
            .style({
              borderRadius: 12,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              padding: 16,
              gap: 12,
            })
            .children(
              line(
                'seats',
                `${quote.plan.name} seats, ${BlockUsagePricingData.plural(quote.seats, 'seat', 'seats')} at ${BlockUsagePricingData.money(quote.plan.monthlyCents)}`,
                BlockUsagePricingData.money(quote.seatsCents),
              ),
              quote.discountCents > 0 &&
                line(
                  'discount',
                  'Yearly billing, 20% off seats',
                  `-${BlockUsagePricingData.money(quote.discountCents)}`,
                  true,
                ),
              quote.extra > 0 &&
                line(
                  'extra',
                  `${BlockUsagePricingData.count(quote.extra)} extra bookings at $0.03`,
                  BlockUsagePricingData.money(quote.extraCents),
                  true,
                ),
              h.view.style({ height: 1, backgroundColor: theme.line }),
              h.view
                .style({
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                })
                .children(
                  h.text.style({ ...bodyText, fontWeight: '500' }).children('Estimated a month'),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 18,
                      lineHeight: 28,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(
                      rollingNumber(h, {
                        key: 'pricing-total',
                        text: BlockUsagePricingData.money(quote.totalCents),
                      }),
                    ),
                ),
            ),
          h.view
            .style({
              borderRadius: 12,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              backgroundColor: theme.bg,
              padding: 20,
              gap: 18,
            })
            .children(
              h.view
                .prop('accessible', true)
                .prop('accessibilityLabel', `Recommended: ${quote.plan.name}`)
                .style({ gap: 6 })
                .children(
                  h.view.style({ flexDirection: 'row', gap: 6 }).children(
                    BlockUsagePricingData.PLANS.map((plan, index) => {
                      const segColor = BlockUsagePricingData.SEGMENT_COLORS[index] ?? 'accent';
                      const activeBg = segColor === 'accent' ? theme.accent : nativeColor(segColor);
                      const bg = index <= planIndex ? activeBg : theme.press;
                      return h.view.key(plan.id).style({
                        flex: 1,
                        height: 6,
                        borderRadius: NativeTokens.nativeMetrics.radiusPill,
                        backgroundColor: bg,
                      });
                    }),
                  ),
                  h.view.style({ flexDirection: 'row', gap: 6 }).children(
                    BlockUsagePricingData.PLANS.map((plan, index) =>
                      h.text
                        .key(plan.id)
                        .style({
                          ...smallMuted,
                          flex: 1,
                          color: index === planIndex ? theme.fg : theme.fgMuted,
                        })
                        .children(plan.name),
                    ),
                  ),
                ),
              h.view.style({ gap: 6 }).children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 24,
                    lineHeight: 32,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(quote.plan.name),
                h.text.style(mutedText).children(reason),
              ),
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'baseline',
                  flexWrap: 'wrap',
                  gap: 6,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 30,
                      lineHeight: 36,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(
                      rollingNumber(h, {
                        key: 'pricing-hero',
                        text: BlockUsagePricingData.money(quote.totalCents),
                      }),
                    ),
                  h.text
                    .style(mutedText)
                    .children(model.yearly ? 'a month, billed yearly' : 'a month'),
                ),
              h.view.children(
                specRow(
                  'Practitioners',
                  Number.isFinite(quote.plan.cap)
                    ? `Up to ${BlockUsagePricingData.count(quote.plan.cap)}`
                    : 'No limit',
                ),
                specRow('Bookings a month', BlockUsagePricingData.count(spec.bookings)),
                specRow('Room calendars', spec.rooms),
                specRow('Reminders', spec.reminders),
                spec.frontDesk && specRow('Front desk check-in', 'Included'),
                spec.reports && specRow('Reports across clinics', 'Included'),
              ),
              h.view.style({ gap: 10 }).children(
                Pressable(h, { props: { pressedStyle: { opacity: 0.85 } } })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `Start a free trial of ${quote.plan.name}`)
                  .style({
                    ...chrome.button.view,
                    ...chrome.primary.view,
                    height: 40,
                    paddingHorizontal: 16,
                  })
                  .children(
                    h.text
                      .style({ ...chrome.button.text, ...chrome.primary.text })
                      .children(`Start a free trial of ${quote.plan.name}`),
                    icon(h, { icon: ChevronRight, size: 16, color: theme.onAccent }),
                  ),
                h.text
                  .style({ ...smallMuted, textAlign: 'center' })
                  .children('14 days free. Fernhill asks for no card until the trial ends.'),
              ),
            ),
        ),
      );
  },
});

/**
 * Usage pricing plan finder: choose team size, monthly bookings and billing
 * cadence to get the cheapest Fernhill plan with a line-by-line estimate.
 */
export function blockUsagePricing<M>(h: ThemedH<M>, options: BlockUsagePricingOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
