import type { LoadingStateOptions } from '@repo/design-system/ui/loading-state-options';
import * as LoadingStateState from '@repo/design-system/ui/loading-state-state';
import { loadingState as styles } from '@repo/design-system/ui/styles/loading-state';
import {
  loadingMotion,
  pixelDelay,
} from '@repo/design-system/ui/web/internal/loading-state.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/**
 * ```ts
 * LoadingState(h, { label: 'Reading files', variant: 'Orbit', elapsed: model.seconds });
 * ```
 */
export function loadingState<M>(h: Html.H<M>, options: LoadingStateOptions) {
  const { label, elapsed, className } = options;
  const variant = options.variant ?? 'Drive';
  const { delays, round } = LoadingStateState.patterns[variant];
  const motion = variant === 'Orbit' ? loadingMotion.orbit : loadingMotion.drive;
  return h.div
    .attrs({ role: 'status', 'aria-live': 'polite' })
    .class(stylex.props(styles.root).className, className)
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(stylex.props(styles.grid).className)
        .children(
          delays.map((delay, index) =>
            h.span
              .key(String(index))
              .class(
                stylex.props(
                  styles.pixel,
                  round && styles.round,
                  delay === null ? styles.off : [styles.rest, motion, pixelDelay(delay)],
                ).className,
              ),
          ),
        ),
      h.span.class(stylex.props(styles.label, loadingMotion.shimmer).className).children(label),
      elapsed !== undefined &&
        h.span
          .class(stylex.props(styles.elapsed).className)
          .children(LoadingStateState.formatElapsed(elapsed)),
    );
}
