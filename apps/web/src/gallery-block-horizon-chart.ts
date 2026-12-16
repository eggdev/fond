import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { horizonOptions } from '@repo/application/ui/gallery-horizon-chart';
import { blockHorizonChart } from '@repo/design-system/ui/web/block-horizon-chart';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const bookings = GalleryAnalytics.loadSimulator('GalleryBlockHorizonChart');

/** The bookings failed to load; Retry loads them. */
const Failing = Html.component(bookings.spec).make({
  ...bookings.state,
  view: (h, model) =>
    blockHorizonChart(h, {
      key: 'horizon-chart',
      ...horizonOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The strips with sample bookings, then their loading, error and empty states. */
export function galleryBlockHorizonChart<M>(h: Html.H<M>) {
  return {
    'block-horizon-chart': () =>
      blockStates(
        h,
        blockHorizonChart(h, { key: 'horizon-chart', ...horizonOptions() }),
        blockHorizonChart(h, { key: 'loading', ...horizonOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('bookings', 'error') }),
        blockHorizonChart(h, { key: 'empty', ...horizonOptions(false) }),
      ),
  };
}
