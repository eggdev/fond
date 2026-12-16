import { terrainOptions } from '@repo/application/ui/gallery-activity-terrain';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { blockActivityTerrain } from '@repo/design-system/ui/web/block-activity-terrain';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const activity = GalleryAnalytics.loadSimulator('GalleryBlockActivityTerrain');

/** The activity failed to load; Retry loads it. */
const Failing = Html.component(activity.spec).make({
  ...activity.state,
  view: (h, model) =>
    blockActivityTerrain(h, {
      key: 'activity-terrain',
      ...terrainOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the activity. Try again.',
      onRetry: () => activity.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The terrain with a sample week, then its loading, error and empty states. */
export function galleryBlockActivityTerrain<M>(h: Html.H<M>) {
  return {
    'block-activity-terrain': () =>
      blockStates(
        h,
        blockActivityTerrain(h, { key: 'activity-terrain', ...terrainOptions() }),
        blockActivityTerrain(h, { key: 'loading', ...terrainOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('activity', 'error') }),
        blockActivityTerrain(h, { key: 'empty', ...terrainOptions(false) }),
      ),
  };
}
