import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { revenueOptions } from '@repo/application/ui/gallery-revenue-explorer';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRevenueExplorer } from '@repo/design-system/ui/native/block-revenue-explorer';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const billing = GalleryAnalytics.loadSimulator('NativeGalleryBlockRevenueExplorer');

/** The revenue failed to load; Retry loads it. */
const Failing = Native.component({ ...billing.spec, reads: Theme.nativeThemeReads }).make({
  ...billing.state,
  view: (h, model) =>
    blockRevenueExplorer(h, {
      key: 'revenue-explorer',
      ...revenueOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the revenue. Try again.',
      onRetry: () => billing.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The explorer with two sample years, then its loading, error and empty states. */
export function galleryBlockRevenueExplorer<M>(h: ThemedH<M>) {
  return {
    'block-revenue-explorer': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          blockRevenueExplorer(h, { key: 'revenue-explorer', ...revenueOptions() }),
          blockRevenueExplorer(h, { key: 'loading', ...revenueOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('revenue', 'error') }),
          blockRevenueExplorer(h, { key: 'empty', ...revenueOptions(false) }),
        ),
  };
}
