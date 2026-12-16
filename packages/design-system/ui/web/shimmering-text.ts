import * as UiShimmeringTextOptions from '@repo/design-system/ui/shimmering-text-options';
import type { ShimmeringTextOptions } from '@repo/design-system/ui/shimmering-text-options';
import { textEffects } from '@repo/design-system/ui/styles/text-effects';
import { textEffectsWeb } from '@repo/design-system/ui/web/internal/text-effects.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/**
 * A band of light that sweeps across a line. The text is real text in a visually hidden
 * span and the painted copy is decorative. `prefers-reduced-motion: reduce` leaves the
 * letters still in the base color.
 */
export const shimmeringText = <M>(h: Html.H<M>, options: ShimmeringTextOptions) => {
  const {
    text,
    stagger = UiShimmeringTextOptions.SHIMMER_STAGGER,
    rise = UiShimmeringTextOptions.SHIMMER_RISE,
    pause = UiShimmeringTextOptions.SHIMMER_PAUSE,
  } = options;
  const cycle = UiShimmeringTextOptions.shimmerCycle([...text].length, stagger, rise, pause);
  const letters = h.span
    .key('letters')
    .attr('aria-hidden', 'true')
    .class(stylex.props(textEffectsWeb.shimmerLetters).className);
  const painted =
    options.reducedMotion === true ? letters : letters.style({ animationDuration: `${cycle}s` });
  return h.span
    .attr('data-shimmer-cycle', String(cycle))
    .class(stylex.props(textEffects.shimmer, textEffectsWeb.shimmer).className, options.className)
    .children(
      h.span.key('text').class(stylex.props(textEffectsWeb.srOnly).className).children(text),
      painted.children(text),
    );
};
