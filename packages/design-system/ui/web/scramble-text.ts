import type { ScrambleTextOptions } from '@repo/design-system/ui/scramble-text-options';
import * as ScrambleTextState from '@repo/design-system/ui/scramble-text-state';
import { textEffects } from '@repo/design-system/ui/styles/text-effects';
import { textEffectsWeb } from '@repo/design-system/ui/web/internal/text-effects.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const Control = Html.component({
  name: 'ScrambleText',
  props: ScrambleTextState.scrambleProps,
  model: ScrambleTextState.ScrambleModel,
  message: ScrambleTextState.ScrambleMessage,
}).make({
  init: ($) => ScrambleTextState.scrambleStart($.props.text),
  update: {
    Restarted: ($, { text }) => $.evolve(ScrambleTextState.scrambleStart(text)),
    Stepped: ($, { text, from }) =>
      $.evolve(ScrambleTextState.scrambleAdvance($.model, text, from)),
  },
  subscriptions: ({ model, props }) => ScrambleTextState.scrambleSubscriptions(model, props),
  view: (h, model) =>
    h.span
      .class(
        stylex.props(textEffects.scramble, textEffectsWeb.scramble).className,
        h.props.className,
      )
      .children(
        h.span
          .key('shown')
          .attr('aria-hidden', 'true')
          .children(ScrambleTextState.scrambleShown(model, h.props.text, h.props.reducedMotion)),
        h.span
          .key('live')
          .attr('aria-live', 'polite')
          .attr('aria-atomic', 'true')
          .class(stylex.props(textEffectsWeb.srOnly).className)
          .children(h.props.text),
      ),
});

/** Text that resolves out of noise, one character at a time, on mount and whenever `text` changes. */
export const scrambleText = <M>(h: Html.H<M>, options: ScrambleTextOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
