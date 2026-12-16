import { thinkingIndicator as thinkingIndicatorStyles } from '@repo/design-system/ui/styles/thinking-indicator';
import type { ThinkingIndicatorOptions } from '@repo/design-system/ui/thinking-indicator-options';
import * as ThinkingIndicatorState from '@repo/design-system/ui/thinking-indicator-state';
import { motion } from '@repo/design-system/ui/web/internal/thinking-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

const Control = Html.component({
  name: 'ThinkingIndicator',
  props: Schema.Struct({
    words: Schema.Array(Schema.String),
    intervalMs: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: ThinkingIndicatorState.IndicatorModel,
  message: ThinkingIndicatorState.IndicatorMessage,
}).make({
  init: () => ({ ticks: 0 }),
  update: {
    Ticked: ($, { from }) => (from === $.model.ticks ? $.evolve({ ticks: from + 1 }) : $.model),
  },
  subscriptions: ({ model, props }) => ThinkingIndicatorState.indicatorSubscriptions(model, props),
  view: (h, model) =>
    h.div
      .class(stylex.props(thinkingIndicatorStyles.root).className, h.props.className)
      .attrs({ role: 'status', 'aria-live': 'polite' })
      .children(
        h.svg
          .attrs({
            'aria-hidden': 'true',
            width: '20',
            height: '20',
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': '1.5',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          })
          .class(stylex.props(thinkingIndicatorStyles.icon, motion.pulse).className)
          .children(h.path.attr('d', ThinkingIndicatorState.indicatorCirclePath)),
        h.span.class(stylex.props(motion.wordTrack).className).children(
          h.span
            .attr('aria-hidden', 'true')
            .class(stylex.props(thinkingIndicatorStyles.label, motion.wordSpacer).className)
            .children(ThinkingIndicatorState.widestWord(h.props.words)),
          h.span
            .key(`word-${model.ticks}`)
            .class(
              stylex.props(
                thinkingIndicatorStyles.label,
                motion.wordSlot,
                model.ticks > 0 && motion.wordEnter,
              ).className,
            )
            .children(ThinkingIndicatorState.wordAt(h.props.words, model.ticks)),
        ),
      ),
});

/** An animated status with a pulsing glyph and a label that rotates through `words`. */
export const thinkingIndicator = <M>(h: Html.H<M>, options: ThinkingIndicatorOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      words: options.words?.length ? options.words : ThinkingIndicatorState.defaultWords,
      intervalMs: options.intervalMs ?? ThinkingIndicatorState.defaultIntervalMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
