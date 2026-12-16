import { thinkingReasoning as thinkingReasoningStyles } from '@repo/design-system/ui/styles/thinking-reasoning';
import type { ThinkingReasoningOptions } from '@repo/design-system/ui/thinking-reasoning-options';
import * as ThinkingReasoningState from '@repo/design-system/ui/thinking-reasoning-state';
import { motion } from '@repo/design-system/ui/web/internal/thinking-motion.stylex';
import { viewportFade } from '@repo/design-system/ui/web/internal/thinking-viewport';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const chevronPath = 'm4.5 15.75 7.5-7.5 7.5 7.5';

const Control = Html.component({
  name: 'ThinkingReasoning',
  props: ThinkingReasoningState.reasoningProps,
  model: ThinkingReasoningState.ThinkingReasoningModel,
  message: ThinkingReasoningState.ThinkingReasoningMessage,
}).make({
  init: ({ props }) => ThinkingReasoningState.initialReasoning(props),
  subscriptions: ({ model, props }) => ThinkingReasoningState.reasoningSubscriptions(model, props),
  update: {
    Advanced: ($, { from }) => ThinkingReasoningState.advance($.model, $.props, from),
    Toggled: ($) => ($.model.done ? $.evolve({ open: !$.model.open }) : $.model),
  },
  view: (h, model) => {
    const expanded = !model.done || model.open;
    const viewport = ThinkingReasoningState.reasoningViewport(model.count, model.done, model.open);
    const lines = h.props.sentences.slice(0, model.count);
    const header = h.button
      .attrs({
        type: 'button',
        'aria-expanded': expanded ? 'true' : 'false',
      })
      .class(stylex.props(thinkingReasoningStyles.header, !model.done && motion.waiting).className);

    return h.div
      .class(stylex.props(thinkingReasoningStyles.root, motion.reasoningRoot).className)
      .children(
        (model.done
          ? header.on('click', ThinkingReasoningState.ThinkingReasoningMessage.Toggled())
          : header
        ).children(
          model.done
            ? h.span
                .key('label-done')
                .class(stylex.props(motion.labelMuted).className)
                .children(
                  h.span.class(stylex.props(motion.labelVerb).className).children('Thought'),
                  ` for ${ThinkingReasoningState.reasoningElapsedSeconds(h.props.sentences)}s`,
                )
            : h.span
                .key('label-thinking')
                .class(stylex.props(motion.labelMuted, motion.shimmer).className)
                .children('Thinking…'),
          model.done &&
            h.svg
              .key('chevron')
              .attrs({
                viewBox: '0 0 24 24',
                width: '12',
                height: '12',
                'aria-hidden': 'true',
              })
              .class(stylex.props(motion.chevron, expanded && motion.chevronExpanded).className)
              .children(
                h.path.attrs({
                  d: chevronPath,
                  fill: 'none',
                  stroke: 'currentColor',
                  'stroke-width': '1.8',
                  'stroke-linecap': 'round',
                  'stroke-linejoin': 'round',
                }),
              ),
        ),
        expanded &&
          h.div
            .key(model.done ? 'history' : 'stream')
            .class(stylex.props(thinkingReasoningStyles.viewport, motion.viewport).className)
            .style({
              height: `${viewport.height}px`,
              overflowY: viewport.scrollable ? 'auto' : 'hidden',
            })
            .onMount(viewportFade({ capped: viewport.capped, scrollable: viewport.scrollable }))
            .children(
              h.div
                .class(stylex.props(thinkingReasoningStyles.sentences, motion.stream).className)
                .style({ transform: `translateY(${viewport.offset}px)` })
                .children(
                  lines.map((line, index) =>
                    h.p
                      .key(String(index))
                      .class(
                        stylex.props(thinkingReasoningStyles.sentence, motion.sentence).className,
                      )
                      .children(line),
                  ),
                ),
            ),
      );
  },
});

/** Reasoning sentences that stream in over time and fold into a toggleable "Thought for 5s" summary. */
export const thinkingReasoning = <M>(h: Html.H<M>, options: ThinkingReasoningOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      reducedMotion:
        typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
      defaultOpen: options.defaultOpen === true,
      sentences: options.sentences ?? ThinkingReasoningState.sampleSentences,
    },
  });
