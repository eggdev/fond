import type { AiCssStreamingTextOptions } from '@repo/design-system/ui/aicss-streaming-text-options';
import * as AicssStreamingTextState from '@repo/design-system/ui/aicss-streaming-text-state';
import { aicssStreamingText } from '@repo/design-system/ui/styles/aicss-streaming-text';
import { aicssStreamingTextWeb } from '@repo/design-system/ui/web/internal/aicss-streaming-text.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

const Control = Html.component({
  name: 'AiCssStreamingText',
  props: Schema.Struct({
    text: Schema.String,
    intervalMs: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: AicssStreamingTextState.StreamingModel,
  message: AicssStreamingTextState.StreamingMessage,
}).make({
  init: () => ({ shown: 0 }),
  update: {
    Revealed: ($, { from }) =>
      from === $.model.shown
        ? $.evolve({ shown: from + AicssStreamingTextState.revealStep })
        : $.model,
  },
  subscriptions: ({ model, props }) => AicssStreamingTextState.streamingSubscriptions(model, props),
  view: (h, model) => {
    const streaming = AicssStreamingTextState.isStreaming(h.props.text, model.shown);
    return h.p
      .class(stylex.props(aicssStreamingText.prose).className, h.props.className)
      .attr('aria-live', 'polite')
      .children(
        AicssStreamingTextState.revealedText(h.props.text, model.shown),
        h.span
          .attr('aria-hidden', 'true')
          .class(
            stylex.props(
              aicssStreamingText.caret,
              aicssStreamingTextWeb.caret,
              streaming && aicssStreamingTextWeb.steady,
            ).className,
          ),
      );
  },
});

/** Reveals a reply two characters at a time behind a caret that blinks once the stream is done. */
export const aiCssStreamingText = <M>(h: Html.H<M>, options: AiCssStreamingTextOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      intervalMs: options.intervalMs ?? AicssStreamingTextState.defaultIntervalMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
