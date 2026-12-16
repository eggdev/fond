import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { horizonOptions } from '@repo/application/ui/gallery-horizon-chart';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockHorizonChart } from '@repo/design-system/ui/native/block-horizon-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const bookings = GalleryAnalytics.loadSimulator('NativeGalleryBlockHorizonChart');

/** The bookings failed to load; Retry loads them. */
const Failing = Native.component({ ...bookings.spec, reads: Theme.nativeThemeReads }).make({
  ...bookings.state,
  view: (h, model) =>
    blockHorizonChart(h, {
      key: 'horizon-chart',
      ...horizonOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The strips with sample bookings, then their loading, error and empty states. */
export function galleryBlockHorizonChart<M>(h: ThemedH<M>) {
  return {
    'block-horizon-chart': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          blockHorizonChart(h, { key: 'horizon-chart', ...horizonOptions() }),
          blockHorizonChart(h, { key: 'loading', ...horizonOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('bookings', 'error') }),
          blockHorizonChart(h, { key: 'empty', ...horizonOptions(false) }),
        ),
  };
}
