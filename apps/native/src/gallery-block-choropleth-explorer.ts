import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { choroplethOptions } from '@repo/application/ui/gallery-choropleth-explorer';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockChoroplethExplorer } from '@repo/design-system/ui/native/block-choropleth-explorer';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const regions = GalleryAnalytics.loadSimulator('NativeGalleryBlockChoroplethExplorer');

/** The regions failed to load; Retry loads them. */
const Failing = Native.component({ ...regions.spec, reads: Theme.nativeThemeReads }).make({
  ...regions.state,
  view: (h, model) =>
    blockChoroplethExplorer(h, {
      key: 'choropleth-explorer',
      ...choroplethOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the regions. Try again.',
      onRetry: () => regions.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The map with sample regions, then its loading, error and empty states. */
export function galleryBlockChoroplethExplorer<M>(h: ThemedH<M>) {
  return {
    'block-choropleth-explorer': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        blockChoroplethExplorer(h, { key: 'choropleth-explorer', ...choroplethOptions() }),
        blockChoroplethExplorer(h, {
          key: 'loading',
          ...choroplethOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('regions', 'error') }),
        blockChoroplethExplorer(h, { key: 'empty', ...choroplethOptions(false) }),
      ),
  };
}
