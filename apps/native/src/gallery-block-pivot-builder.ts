import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { pivotOptions } from '@repo/application/ui/gallery-pivot-builder';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockPivotBuilder } from '@repo/design-system/ui/native/block-pivot-builder';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const bookings = GalleryAnalytics.loadSimulator('NativeGalleryBlockPivotBuilder');

/** The bookings failed to load; Retry loads them. */
const Failing = Native.component({ ...bookings.spec, reads: Theme.nativeThemeReads }).make({
  ...bookings.state,
  view: (h, model) =>
    blockPivotBuilder(h, {
      key: 'pivot-builder',
      ...pivotOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The table with sample bookings, then its loading, error and empty states. */
export function galleryBlockPivotBuilder<M>(h: ThemedH<M>) {
  return {
    'block-pivot-builder': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          blockPivotBuilder(h, { key: 'pivot-builder', ...pivotOptions() }),
          blockPivotBuilder(h, { key: 'loading', ...pivotOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('bookings', 'error') }),
          blockPivotBuilder(h, { key: 'empty', ...pivotOptions(false) }),
        ),
  };
}
