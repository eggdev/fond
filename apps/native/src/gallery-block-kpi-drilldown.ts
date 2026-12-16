import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as KpiDrilldown from '@repo/design-system/fixtures/kpi-drilldown';
import type { KpiMetric } from '@repo/design-system/ui/block-kpi-drilldown-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockKpiDrilldown } from '@repo/design-system/ui/native/block-kpi-drilldown';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const activity = GalleryAnalytics.loadSimulator('NativeGalleryBlockKpiDrilldown');
const daysOf = (range: string) => KpiDrilldown.kpiRanges.find((r) => r.value === range)?.days ?? 30;

const options = (metrics: ReadonlyArray<KpiMetric>, range: string) => ({
  title: 'Clinic activity',
  subtitle: KpiDrilldown.kpiSubtitleFor(daysOf(range)),
  locale: 'en-US',
  metrics,
  ranges: KpiDrilldown.kpiRanges,
  range,
  breakdownTitle: 'By clinic',
  breakdownLabel: 'Clinic',
  breakdownTotalLabel: 'All clinics',
  empty: { title: 'No activity yet', description: 'Bookings show here once clinics take them.' },
});

const Live = Native.component({ ...activity.spec, reads: Theme.nativeThemeReads }).make({
  ...activity.state,
  view: (h, model) =>
    blockKpiDrilldown(h, {
      key: 'kpi-drilldown',
      ...options(KpiDrilldown.kpiMetricsFor(daysOf(model.data.view)), model.data.view),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'The diary did not answer. Try again in a moment.',
      onRangeChange: (view) => activity.ask(GalleryAnalytics.LoadIntent.Changed({ view })),
      onRetry: () => activity.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The block with activity that loads per range, then its loading, error and empty states. */
export function galleryBlockKpiDrilldown<M>(h: ThemedH<M>) {
  return {
    'block-kpi-drilldown': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          Live(h, { key: 'live', props: GalleryAnalytics.loadInitial('30') }),
          blockKpiDrilldown(h, { key: 'loading', ...options([], '30'), status: 'loading' }),
          Live(h, { key: 'error', props: GalleryAnalytics.loadInitial('30', 'error') }),
          blockKpiDrilldown(h, { key: 'empty', ...options([], '30') }),
        ),
  };
}
