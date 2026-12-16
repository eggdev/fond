import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { journeyFlowOptions } from '@repo/application/ui/gallery-journey-flow';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockJourneyFlow } from '@repo/design-system/ui/native/block-journey-flow';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const visits = GalleryAnalytics.loadSimulator('NativeGalleryBlockJourneyFlow');

/** The visits failed to load; Retry loads them. */
const Failing = Native.component({ ...visits.spec, reads: Theme.nativeThemeReads }).make({
  ...visits.state,
  view: (h, model) =>
    blockJourneyFlow(h, {
      key: 'journey-flow',
      ...journeyFlowOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the visits. Try again.',
      onRetry: () => visits.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The funnel with sample visits, then its loading, error and empty states. */
export function galleryBlockJourneyFlow<M>(h: ThemedH<M>) {
  return {
    'block-journey-flow': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          blockJourneyFlow(h, { key: 'journey-flow', ...journeyFlowOptions() }),
          blockJourneyFlow(h, { key: 'loading', ...journeyFlowOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('visits', 'error') }),
          blockJourneyFlow(h, { key: 'empty', ...journeyFlowOptions(false) }),
        ),
  };
}
