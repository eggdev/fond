import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { replayOptions } from '@repo/application/ui/gallery-line-replay';
import { blockLineReplay } from '@repo/design-system/ui/web/block-line-replay';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const visits = GalleryAnalytics.loadSimulator('GalleryBlockLineReplay');

/** The visits failed to load; Retry loads them. */
const Failing = Html.component(visits.spec).make({
  ...visits.state,
  view: (h, model) =>
    blockLineReplay(h, {
      key: 'line-replay',
      ...replayOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the visits. Try again.',
      onRetry: () => visits.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The replay with a sample day, then its loading, error and empty states. */
export function galleryBlockLineReplay<M>(h: Html.H<M>) {
  return {
    'block-line-replay': () =>
      blockStates(
        h,
        blockLineReplay(h, { key: 'line-replay', ...replayOptions() }),
        blockLineReplay(h, { key: 'loading', ...replayOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('visits', 'error') }),
        blockLineReplay(h, { key: 'empty', ...replayOptions(false) }),
      ),
  };
}
