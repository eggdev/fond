import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { explodedOptions } from '@repo/application/ui/gallery-exploded-view';
import { blockExplodedView } from '@repo/design-system/ui/web/block-exploded-view';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const takings = GalleryAnalytics.loadSimulator('GalleryBlockExplodedView');

/** The takings failed to load; Retry loads them. */
const Failing = Html.component(takings.spec).make({
  ...takings.state,
  view: (h, model) =>
    blockExplodedView(h, {
      key: 'exploded-view',
      ...explodedOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the takings. Try again.',
      onRetry: () => takings.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The screen with sample takings, then its loading, error and empty states. */
export function galleryBlockExplodedView<M>(h: Html.H<M>) {
  return {
    'block-exploded-view': () =>
      blockStates(
        h,
        blockExplodedView(h, { key: 'exploded-view', ...explodedOptions() }),
        blockExplodedView(h, { key: 'loading', ...explodedOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('takings', 'error') }),
        blockExplodedView(h, { key: 'empty', ...explodedOptions(false) }),
      ),
  };
}
