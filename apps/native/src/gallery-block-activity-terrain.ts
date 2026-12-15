import * as Native from '@effect/ui-native/Native';
import { terrainOptions } from '@repo/application/ui/gallery-activity-terrain';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockActivityTerrain } from '@repo/design-system/ui/native/block-activity-terrain';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const activity = GalleryAnalytics.loadSimulator('NativeGalleryBlockActivityTerrain');

/** The activity failed to load; Retry loads it. */
const Failing = Native.component({ ...activity.spec, reads: Theme.nativeThemeReads }).make({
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
export function galleryBlockActivityTerrain<M>(h: ThemedH<M>) {
  return {
    'block-activity-terrain': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          blockActivityTerrain(h, { key: 'activity-terrain', ...terrainOptions() }),
          blockActivityTerrain(h, { key: 'loading', ...terrainOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('activity', 'error') }),
          blockActivityTerrain(h, { key: 'empty', ...terrainOptions(false) }),
        ),
  };
}
