import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as GalleryMarketTerminal from '@repo/application/ui/gallery-market-terminal';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockMarketTerminal } from '@repo/design-system/ui/native/block-market-terminal';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const market = GalleryMarketTerminal.marketSimulator('NativeGalleryBlockMarketTerminal');

/** Prices that stream from the simulated feed, and orders the simulated exchange answers. */
const Live = Native.component({ ...market.spec, reads: Theme.nativeThemeReads }).make({
  ...market.state,
  view: (h, model) =>
    blockMarketTerminal(h, {
      key: 'market-terminal',
      ...GalleryMarketTerminal.marketOptions(),
      ...market.optionsOf(model),
    }),
});

const listings = GalleryAnalytics.loadSimulator('NativeGalleryBlockMarketTerminalLoad');

/** The listings failed to load; Retry loads them. */
const Failing = Native.component({ ...listings.spec, reads: Theme.nativeThemeReads }).make({
  ...listings.state,
  view: (h, model) =>
    blockMarketTerminal(h, {
      key: 'market-terminal',
      ...GalleryMarketTerminal.marketOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the listings. Try again.',
      onRetry: () => listings.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The terminal on a live feed, then its loading, error and empty states. */
export function galleryBlockMarketTerminal<M>(h: ThemedH<M>) {
  return {
    'block-market-terminal': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        Live(h, { key: 'live', props: {} }),
        blockMarketTerminal(h, {
          key: 'loading',
          ...GalleryMarketTerminal.marketOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('listings', 'error') }),
        blockMarketTerminal(h, { key: 'empty', ...GalleryMarketTerminal.marketOptions(false) }),
      ),
  };
}
