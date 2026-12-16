import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { waterfallOptions } from '@repo/application/ui/gallery-mrr-waterfall';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockMrrWaterfall } from '@repo/design-system/ui/native/block-mrr-waterfall';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const revenue = GalleryAnalytics.loadSimulator('NativeGalleryBlockMrrWaterfall');

const Live = Native.component({ ...revenue.spec, reads: Theme.nativeThemeReads }).make({
  ...revenue.state,
  view: (h, model) =>
    blockMrrWaterfall(h, {
      key: 'mrr-waterfall',
      ...waterfallOptions(model.data.view),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the revenue. Try again.',
      onPeriodChange: (view) => revenue.ask(GalleryAnalytics.LoadIntent.Changed({ view })),
      onRetry: () => revenue.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The bridge that loads per period, then its loading, error and empty states. */
export function galleryBlockMrrWaterfall<M>(h: ThemedH<M>) {
  return {
    'block-mrr-waterfall': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        Live(h, { key: 'live', props: GalleryAnalytics.loadInitial('sep') }),
        blockMrrWaterfall(h, {
          key: 'loading',
          ...waterfallOptions('sep', false),
          status: 'loading',
        }),
        Live(h, { key: 'error', props: GalleryAnalytics.loadInitial('sep', 'error') }),
        blockMrrWaterfall(h, { key: 'empty', ...waterfallOptions('sep', false) }),
      ),
  };
}
