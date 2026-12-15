import type { PaymentRange } from '@repo/design-system/ui/studio-charts-options';
import { magneticDropZone } from '@repo/design-system/ui/web/magnetic-drop-zone';
import { studioMemberChart } from '@repo/design-system/ui/web/studio-member-chart';
import { studioPaymentsChart } from '@repo/design-system/ui/web/studio-payments-chart';
import { studioPlanDonut } from '@repo/design-system/ui/web/studio-plan-donut';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  zone: { width: 344, maxWidth: '100%' },
  chart: { width: 560, maxWidth: '100%' },
  wide: { width: 600, maxWidth: '100%' },
});

/** The last 30 days written out; the 90 before them are a steady wave that averages about 12 a day. */
const recent = [
  17, 19, 16, 12, 11, 14, 7, 6, 12, 19, 19, 24, 25, 16, 18, 15, 17, 21, 29, 30, 28, 30, 22, 21, 26,
  26, 27, 31, 38, 33,
];
const earlier = globalThis.Array.from({ length: 90 }, (_, i) =>
  Math.max(2, Math.round(7.2 + i * 0.05 + (Math.sin(i / 4.3) * 4 + Math.sin(i / 1.7) * 2) * 0.8)),
);
export const memberDaily = [...earlier, ...recent];

const month: ReadonlyArray<readonly [string, ReadonlyArray<number>]> = [
  ['Downtown', [129_175, 78_252, 47_569]],
  ['Eastside', [56_000, 46_000, 41_000]],
  ['Riverside', [52_000, 36_000, 28_000]],
  ['Uptown', [30_000, 26_000, 28_925]],
];
const scaled = (factor: number) =>
  month.map(([label, amounts]) => ({
    label,
    amounts: amounts.map((amount) => Math.round((amount * factor) / 100) * 100),
  }));
export const paymentRanges: ReadonlyArray<PaymentRange> = [
  {
    value: 'week',
    label: 'Week',
    caption: 'This week',
    context: 'processed this week',
    change: 6,
    branches: scaled(0.23),
  },
  {
    value: 'month',
    label: 'Month',
    caption: 'This month',
    context: 'processed this month',
    change: 14,
    branches: scaled(1),
  },
  {
    value: 'quarter',
    label: 'Quarter',
    caption: 'This quarter',
    context: 'processed this quarter',
    change: 9,
    branches: scaled(2.9),
  },
  {
    value: 'year',
    label: 'Year',
    caption: 'This year',
    context: 'processed this year',
    change: 21,
    branches: scaled(11.4),
  },
];

const plans = ['Unlimited', '30-day pass', '10-class pack', 'Drop-in', 'Student'];
const planSet = (values: ReadonlyArray<number>) =>
  plans.map((label, i) => ({ label, value: values[i] ?? 0 }));

export function galleryStudioKit<M>(h: Html.H<M>) {
  return {
    'magnetic-drop-zone': () =>
      h.div
        .class(stylex.props(styles.zone).className)
        .children(magneticDropZone(h, { key: 'magnetic-drop-zone' })),
    'studio-member-chart': () =>
      h.div
        .class(stylex.props(styles.chart).className)
        .children(
          studioMemberChart(h, { key: 'members', daily: memberDaily, endDate: '2025-07-14' }),
        ),
    'studio-payments-chart': () =>
      h.div.class(stylex.props(styles.wide).className).children(
        studioPaymentsChart(h, {
          key: 'payments',
          title: 'Payments',
          defaultRange: 'month',
          methods: [{ label: 'Cash' }, { label: 'QR' }, { label: 'Bank' }],
          ranges: paymentRanges,
        }),
      ),
    'studio-plan-donut': () =>
      h.div.class(stylex.props(styles.chart).className).children(
        studioPlanDonut(h, {
          key: 'plans',
          title: 'Members by plan',
          totalLabel: 'total members',
          defaultRange: 'month',
          ranges: [
            {
              value: 'week',
              label: 'Week',
              caption: 'Week to date',
              items: planSet([1389, 902, 471, 430, 309]),
            },
            {
              value: 'month',
              label: 'Month',
              caption: 'Month to date',
              items: planSet([1454, 949, 493, 456, 324]),
            },
            {
              value: 'quarter',
              label: 'Quarter',
              caption: 'Quarter to date',
              items: planSet([1530, 1004, 532, 489, 351]),
            },
            {
              value: 'year',
              label: 'Year',
              caption: 'Year to date',
              items: planSet([1688, 1120, 590, 531, 402]),
            },
          ],
        }),
      ),
  };
}
