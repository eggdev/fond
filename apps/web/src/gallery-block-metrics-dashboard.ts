import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { dashboardOptions } from '@repo/application/ui/gallery-metrics-dashboard';
import { blockMetricsDashboard } from '@repo/design-system/ui/web/block-metrics-dashboard';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const figures = GalleryAnalytics.loadSimulator('GalleryBlockMetricsDashboard');

const Live = Html.component(figures.spec).make({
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
export function galleryBlockMetricsDashboard<M>(h: Html.H<M>) {
  return {
    'block-metrics-dashboard': () =>
      blockStates(
        h,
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
