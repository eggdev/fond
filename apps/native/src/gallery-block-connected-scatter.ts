import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { scatterOptions } from '@repo/application/ui/gallery-connected-scatter';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockConnectedScatter } from '@repo/design-system/ui/native/block-connected-scatter';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const clinics = GalleryAnalytics.loadSimulator('NativeGalleryBlockConnectedScatter');

/** The clinics failed to load; Retry loads them. */
const Failing = Native.component({ ...clinics.spec, reads: Theme.nativeThemeReads }).make({
  ...clinics.state,
  view: (h, model) =>
    blockConnectedScatter(h, {
      key: 'connected-scatter',
      ...scatterOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the clinics. Try again.',
      onRetry: () => clinics.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The scatter with sample channels, then its loading, error and empty states. */
export function galleryBlockConnectedScatter<M>(h: ThemedH<M>) {
  return {
    'block-connected-scatter': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          blockConnectedScatter(h, { key: 'connected-scatter', ...scatterOptions() }),
          blockConnectedScatter(h, { key: 'loading', ...scatterOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('clinics', 'error') }),
          blockConnectedScatter(h, { key: 'empty', ...scatterOptions(false) }),
        ),
  };
}
