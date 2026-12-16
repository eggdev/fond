import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { scatterOptions } from '@repo/application/ui/gallery-connected-scatter';
import { blockConnectedScatter } from '@repo/design-system/ui/web/block-connected-scatter';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const clinics = GalleryAnalytics.loadSimulator('GalleryBlockConnectedScatter');

/** The clinics failed to load; Retry loads them. */
const Failing = Html.component(clinics.spec).make({
  ...clinics.state,
  view: (h, model) =>
    blockConnectedScatter(h, {
      key: 'connected-scatter',
      ...scatterOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the clinics. Try again.',
      onRetry: () => clinics.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The scatter with sample channels, then its loading, error and empty states. */
export function galleryBlockConnectedScatter<M>(h: Html.H<M>) {
  return {
    'block-connected-scatter': () =>
      blockStates(
        h,
        blockConnectedScatter(h, { key: 'connected-scatter', ...scatterOptions() }),
        blockConnectedScatter(h, { key: 'loading', ...scatterOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('clinics', 'error') }),
        blockConnectedScatter(h, { key: 'empty', ...scatterOptions(false) }),
      ),
  };
}
