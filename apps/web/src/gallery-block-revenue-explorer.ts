import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { revenueOptions } from '@repo/application/ui/gallery-revenue-explorer';
import { blockRevenueExplorer } from '@repo/design-system/ui/web/block-revenue-explorer';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const billing = GalleryAnalytics.loadSimulator('GalleryBlockRevenueExplorer');

/** The revenue failed to load; Retry loads it. */
const Failing = Html.component(billing.spec).make({
  ...billing.state,
  view: (h, model) =>
    blockRevenueExplorer(h, {
      key: 'revenue-explorer',
      ...revenueOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the revenue. Try again.',
      onRetry: () => billing.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The explorer with two sample years, then its loading, error and empty states. */
export function galleryBlockRevenueExplorer<M>(h: Html.H<M>) {
  return {
    'block-revenue-explorer': () =>
      blockStates(
        h,
        blockRevenueExplorer(h, { key: 'revenue-explorer', ...revenueOptions() }),
        blockRevenueExplorer(h, { key: 'loading', ...revenueOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('revenue', 'error') }),
        blockRevenueExplorer(h, { key: 'empty', ...revenueOptions(false) }),
      ),
  };
}
