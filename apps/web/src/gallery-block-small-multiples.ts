import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { smallMultiplesOptions } from '@repo/application/ui/gallery-small-multiples';
import { blockSmallMultiples } from '@repo/design-system/ui/web/block-small-multiples';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const bookings = GalleryAnalytics.loadSimulator('GalleryBlockSmallMultiples');

/** The bookings failed to load; Retry loads them. */
const Failing = Html.component(bookings.spec).make({
  ...bookings.state,
  view: (h, model) =>
    blockSmallMultiples(h, {
      key: 'small-multiples',
      ...smallMultiplesOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The charts with sample bookings, then their loading, error and empty states. */
export function galleryBlockSmallMultiples<M>(h: Html.H<M>) {
  return {
    'block-small-multiples': () =>
      blockStates(
        h,
        blockSmallMultiples(h, { key: 'small-multiples', ...smallMultiplesOptions() }),
        blockSmallMultiples(h, {
          key: 'loading',
          ...smallMultiplesOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('bookings', 'error') }),
        blockSmallMultiples(h, { key: 'empty', ...smallMultiplesOptions(false) }),
      ),
  };
}
