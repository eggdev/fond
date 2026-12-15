import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { waterfallOptions } from '@repo/application/ui/gallery-mrr-waterfall';
import { blockMrrWaterfall } from '@repo/design-system/ui/web/block-mrr-waterfall';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const revenue = GalleryAnalytics.loadSimulator('GalleryBlockMrrWaterfall');

const Live = Html.component(revenue.spec).make({
  ...revenue.state,
  view: (h, model) =>
    blockMrrWaterfall(h, {
      key: 'mrr-waterfall',
      ...waterfallOptions(model.data.view),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the revenue. Try again.',
      onPeriodChange: (view) => revenue.ask(GalleryAnalytics.LoadIntent.Changed({ view })),
      onRetry: () => revenue.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The bridge that loads per period, then its loading, error and empty states. */
export function galleryBlockMrrWaterfall<M>(h: Html.H<M>) {
  return {
    'block-mrr-waterfall': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: GalleryAnalytics.loadInitial('sep') }),
        blockMrrWaterfall(h, {
          key: 'loading',
          ...waterfallOptions('sep', false),
          status: 'loading',
        }),
        Live(h, { key: 'error', props: GalleryAnalytics.loadInitial('sep', 'error') }),
        blockMrrWaterfall(h, { key: 'empty', ...waterfallOptions('sep', false) }),
      ),
  };
}
