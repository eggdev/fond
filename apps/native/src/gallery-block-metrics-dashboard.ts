import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { dashboardOptions } from '@repo/application/ui/gallery-metrics-dashboard';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockMetricsDashboard } from '@repo/design-system/ui/native/block-metrics-dashboard';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const figures = GalleryAnalytics.loadSimulator('NativeGalleryBlockMetricsDashboard');

const Live = Native.component({ ...figures.spec, reads: Theme.nativeThemeReads }).make({
  ...figures.state,
  view: (h, model) =>
    blockMetricsDashboard(h, {
      key: 'metrics-dashboard',
      ...dashboardOptions(model.data.view),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the figures. Try again.',
      onRangeChange: (view) => figures.ask(GalleryAnalytics.LoadIntent.Changed({ view })),
      onRetry: () => figures.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The dashboard with figures that load per range, then its loading, error and empty states. */
export function galleryBlockMetricsDashboard<M>(h: ThemedH<M>) {
  return {
    'block-metrics-dashboard': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        Live(h, { key: 'live', props: GalleryAnalytics.loadInitial('30') }),
        blockMetricsDashboard(h, {
          key: 'loading',
          ...dashboardOptions('30', false),
          status: 'loading',
        }),
        Live(h, { key: 'error', props: GalleryAnalytics.loadInitial('30', 'error') }),
        blockMetricsDashboard(h, { key: 'empty', ...dashboardOptions('30', false) }),
      ),
  };
}
