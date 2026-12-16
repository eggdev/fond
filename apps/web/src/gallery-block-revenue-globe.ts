import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { globeOptions } from '@repo/application/ui/gallery-revenue-globe';
import { blockRevenueGlobe } from '@repo/design-system/ui/web/block-revenue-globe';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const day = GalleryAnalytics.loadSimulator('GalleryBlockRevenueGlobe');

/** The payments failed to load; Retry loads them. */
const Failing = Html.component(day.spec).make({
  ...day.state,
  view: (h, model) =>
    blockRevenueGlobe(h, {
      key: 'revenue-globe',
      ...globeOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the payments. Try again.',
      onRetry: () => day.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The globe with a sample day, then its loading, error and empty states. */
export function galleryBlockRevenueGlobe<M>(h: Html.H<M>) {
  return {
    'block-revenue-globe': () =>
      blockStates(
        h,
        blockRevenueGlobe(h, { key: 'revenue-globe', ...globeOptions() }),
        blockRevenueGlobe(h, {
          key: 'loading',
          ...globeOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('payments', 'error') }),
        blockRevenueGlobe(h, { key: 'empty', ...globeOptions(false) }),
      ),
  };
}
