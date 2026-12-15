import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { workOptions } from '@repo/application/ui/gallery-semantic-zoom';
import { blockSemanticZoom } from '@repo/design-system/ui/web/block-semantic-zoom';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const work = GalleryAnalytics.loadSimulator('GalleryBlockSemanticZoom');

/** The work failed to load; Retry loads it. */
const Failing = Html.component(work.spec).make({
  ...work.state,
  view: (h, model) =>
    blockSemanticZoom(h, {
      key: 'semantic-zoom',
      ...workOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the work. Try again.',
      onRetry: () => work.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The map with sample work, then its loading, error and empty states. */
export function galleryBlockSemanticZoom<M>(h: Html.H<M>) {
  return {
    'block-semantic-zoom': () =>
      blockStates(
        h,
        blockSemanticZoom(h, { key: 'semantic-zoom', ...workOptions() }),
        blockSemanticZoom(h, {
          key: 'loading',
          ...workOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('work', 'error') }),
        blockSemanticZoom(h, { key: 'empty', ...workOptions(false) }),
      ),
  };
}
