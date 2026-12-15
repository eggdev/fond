import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { globeOptions } from '@repo/application/ui/gallery-revenue-globe';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRevenueGlobe } from '@repo/design-system/ui/native/block-revenue-globe';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const day = GalleryAnalytics.loadSimulator('NativeGalleryBlockRevenueGlobe');

/** The payments failed to load; Retry loads them. */
const Failing = Native.component({ ...day.spec, reads: Theme.nativeThemeReads }).make({
  ...day.state,
  view: (h, model) =>
    blockRevenueGlobe(h, {
      key: 'revenue-globe',
      ...globeOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the payments. Try again.',
      onRetry: () => day.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The globe with a sample day, then its loading, error and empty states. */
export function galleryBlockRevenueGlobe<M>(h: ThemedH<M>) {
  return {
    'block-revenue-globe': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        blockRevenueGlobe(h, { key: 'revenue-globe', ...globeOptions() }),
        blockRevenueGlobe(h, {
          key: 'loading',
          ...globeOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('payments', 'error') }),
        blockRevenueGlobe(h, { key: 'empty', ...globeOptions(false) }),
      ),
  };
}
