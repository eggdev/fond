import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { smallMultiplesOptions } from '@repo/application/ui/gallery-small-multiples';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockSmallMultiples } from '@repo/design-system/ui/native/block-small-multiples';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const bookings = GalleryAnalytics.loadSimulator('NativeGalleryBlockSmallMultiples');

/** The bookings failed to load; Retry loads them. */
const Failing = Native.component({ ...bookings.spec, reads: Theme.nativeThemeReads }).make({
  ...bookings.state,
  view: (h, model) =>
    blockSmallMultiples(h, {
      key: 'small-multiples',
      ...smallMultiplesOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The charts with sample bookings, then their loading, error and empty states. */
export function galleryBlockSmallMultiples<M>(h: ThemedH<M>) {
  return {
    'block-small-multiples': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        blockSmallMultiples(h, { key: 'small-multiples', ...smallMultiplesOptions() }),
        blockSmallMultiples(h, {
          key: 'loading',
          ...smallMultiplesOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('bookings', 'error') }),
        blockSmallMultiples(h, { key: 'empty', ...smallMultiplesOptions(false) }),
      ),
  };
}
