import { Animation } from '@effect/ui-native/kit';
import type { LoadingStateOptions } from '@repo/design-system/ui/loading-state-options';
import * as LoadingStateState from '@repo/design-system/ui/loading-state-state';
import { loadingState as styles } from '@repo/design-system/ui/native/styles/loading-state';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * ```ts
 * LoadingState(h, { label: 'Reading files', variant: 'Orbit', elapsed: model.seconds });
 * ```
 */
export function loadingState<M>(h: ThemedH<M>, options: LoadingStateOptions) {
  const s = styles(h.reads.theme);
  const { label, elapsed, className } = options;
  const { delays, duration, round } = LoadingStateState.patterns[options.variant ?? 'Drive'];
  const still = h.reads.theme.reducedMotion === true;
  const root = h.view
    .style(s.root.view)
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', label)
    .prop('accessibilityLiveRegion', 'polite');
  return (className ? root.prop('className', className) : root).children(
    h.view
      .style(s.grid.view)
      .prop('accessibilityElementsHidden', true)
      .prop('importantForAccessibility', 'no-hide-descendants')
      .children(
        delays.map((delay, index) => {
          const pixel = h.view.key(String(index)).style({
            ...s.pixel.view,
            ...(round && s.round.view),
            ...(delay === null && s.off.view),
            ...(delay !== null && still && s.rest.view),
          });
          if (delay === null || still) {
            return pixel;
          }
          return pixel.pipe(
            Animation.style(
              { opacity: 1 },
              {
                config: {
                  type: 'frames',
                  frames: LoadingStateState.pixelFrames(delay, duration),
                  iterations: -1,
                },
              },
              { opacity: LoadingStateState.pixelRest },
            ),
          );
        }),
      ),
    h.text.style(s.label.text).children(label),
    elapsed !== undefined &&
      h.text.style(s.elapsed.text).children(LoadingStateState.formatElapsed(elapsed)),
  );
}
