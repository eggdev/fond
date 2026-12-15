import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { workOptions } from '@repo/application/ui/gallery-semantic-zoom';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockSemanticZoom } from '@repo/design-system/ui/native/block-semantic-zoom';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const work = GalleryAnalytics.loadSimulator('NativeGalleryBlockSemanticZoom');

/** The work failed to load; Retry loads it. */
const Failing = Native.component({ ...work.spec, reads: Theme.nativeThemeReads }).make({
  ...work.state,
  view: (h, model) =>
    blockSemanticZoom(h, {
      key: 'semantic-zoom',
      ...workOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the work. Try again.',
      onRetry: () => work.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The map with sample work, then its loading, error and empty states. */
export function galleryBlockSemanticZoom<M>(h: ThemedH<M>) {
  return {
    'block-semantic-zoom': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        blockSemanticZoom(h, { key: 'semantic-zoom', ...workOptions() }),
        blockSemanticZoom(h, {
          key: 'loading',
          ...workOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('work', 'error') }),
        blockSemanticZoom(h, { key: 'empty', ...workOptions(false) }),
      ),
  };
}
