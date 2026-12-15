import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { galaxyOptions } from '@repo/application/ui/gallery-customer-galaxy';
import { blockCustomerGalaxy } from '@repo/design-system/ui/web/block-customer-galaxy';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const book = GalleryAnalytics.loadSimulator('GalleryBlockCustomerGalaxy');

/** The accounts failed to load; Retry loads them. */
const Failing = Html.component(book.spec).make({
  ...book.state,
  view: (h, model) =>
    blockCustomerGalaxy(h, {
      key: 'customer-galaxy',
      ...galaxyOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the accounts. Try again.',
      onRetry: () => book.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The galaxy with a sample book, then its loading, error and empty states. */
export function galleryBlockCustomerGalaxy<M>(h: Html.H<M>) {
  return {
    'block-customer-galaxy': () =>
      blockStates(
        h,
        blockCustomerGalaxy(h, { key: 'customer-galaxy', ...galaxyOptions() }),
        blockCustomerGalaxy(h, {
          key: 'loading',
          ...galaxyOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('accounts', 'error') }),
        blockCustomerGalaxy(h, { key: 'empty', ...galaxyOptions(false) }),
      ),
  };
}
