import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { cohortOptions } from '@repo/application/ui/gallery-cohort-retention';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockCohortRetention } from '@repo/design-system/ui/native/block-cohort-retention';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const retention = GalleryAnalytics.loadSimulator('NativeGalleryBlockCohortRetention');

const Live = Native.component({ ...retention.spec, reads: Theme.nativeThemeReads }).make({
  ...retention.state,
  view: (h, model) =>
    blockCohortRetention(h, {
      key: 'cohort-retention',
      ...cohortOptions(model.data.view),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the signups. Try again.',
      onSegmentChange: (view) => retention.ask(GalleryAnalytics.LoadIntent.Changed({ view })),
      onRetry: () => retention.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** Retention that loads per segment, then its loading, error and empty states. */
export function galleryBlockCohortRetention<M>(h: ThemedH<M>) {
  return {
    'block-cohort-retention': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        Live(h, { key: 'live', props: GalleryAnalytics.loadInitial('all') }),
        blockCohortRetention(h, {
          key: 'loading',
          ...cohortOptions('all', false),
          status: 'loading',
        }),
        Live(h, { key: 'error', props: GalleryAnalytics.loadInitial('all', 'error') }),
        blockCohortRetention(h, { key: 'empty', ...cohortOptions('all', false) }),
      ),
  };
}
