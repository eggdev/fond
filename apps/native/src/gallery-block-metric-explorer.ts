import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { explorerOptions } from '@repo/application/ui/gallery-metric-explorer';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockMetricExplorer } from '@repo/design-system/ui/native/block-metric-explorer';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const weeks = GalleryAnalytics.loadSimulator('NativeGalleryBlockMetricExplorer');

/** The weeks failed to load; Retry loads them. */
const Failing = Native.component({ ...weeks.spec, reads: Theme.nativeThemeReads }).make({
  ...weeks.state,
  view: (h, model) =>
    blockMetricExplorer(h, {
      key: 'metric-explorer',
      ...explorerOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the weeks. Try again.',
      onRetry: () => weeks.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The explorer with a sample year, then its loading, error and empty states. */
export function galleryBlockMetricExplorer<M>(h: ThemedH<M>) {
  return {
    'block-metric-explorer': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          blockMetricExplorer(h, { key: 'metric-explorer', ...explorerOptions() }),
          blockMetricExplorer(h, { key: 'loading', ...explorerOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('weeks', 'error') }),
          blockMetricExplorer(h, { key: 'empty', ...explorerOptions(false) }),
        ),
  };
}
