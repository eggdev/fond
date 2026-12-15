import type { StreamingCodeOptions } from '@repo/design-system/ui/streaming-code-options';
import * as StreamingCodeState from '@repo/design-system/ui/streaming-code-state';
import { streamingCode as streamingCodeStyles } from '@repo/design-system/ui/styles/streaming-code';
import { button } from '@repo/design-system/ui/web/button';
import { streamingMotion } from '@repo/design-system/ui/web/internal/streaming.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const writeWebClipboard = (value: string) => navigator.clipboard.writeText(value);
/** The system setting, read when the component is made. */
const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const Control = Html.component({
  name: 'StreamingCode',
  props: StreamingCodeState.StreamingCodeProps,
  model: StreamingCodeState.StreamingCodeModel,
  message: StreamingCodeState.StreamingCodeMessage,
  events: StreamingCodeState.StreamingCodeEvents,
}).make({
  init: ($) => StreamingCodeState.initialCodeModel($.props),
  update: {
    Ticked: ($, { from }) =>
      from === $.model.count
        ? $.evolve({ count: StreamingCodeState.nextCount($.model.count, $.props.lines.length) })
        : $.model,
    Replayed: ($) => $.evolve(StreamingCodeState.codeReduce($.model, $.props, 'Replayed')),
    PauseToggled: ($) => $.evolve(StreamingCodeState.codeReduce($.model, $.props, 'PauseToggled')),
    Stepped: ($) => $.evolve(StreamingCodeState.codeReduce($.model, $.props, 'Stepped')),
    CopyPressed: ($) =>
      $.emit(StreamingCodeState.StreamingCodeEvents.Copied()).run(
        StreamingCodeState.writeCode.make({ value: $.props.raw, writeText: $.props.writeText }),
      ),
    CopySucceeded: ($) => $.evolve({ copied: true, generation: $.model.generation + 1 }),
    CopyFailed: ($) => $.model,
    CopyReset: ($, { generation }) =>
      generation === $.model.generation ? $.evolve({ copied: false }) : $.model,
  },
  subscriptions: ({ model, props }) => StreamingCodeState.codeSubscriptions(model, props),
  view: (h, model) => {
    const { lines, reducedMotion } = h.props;
    const shown = StreamingCodeState.visibleLines(model, h.props);
    const streaming = shown < lines.length;
    const control = (label: string, onPress: typeof StreamingCodeState.StreamingCodeMessage.Type) =>
      button(h, { label, variant: 'ghost', size: 'sm', onPress });
    return h.div
      .attr('role', 'group')
      .attr('aria-label', h.props.filename)
      .class(stylex.props(streamingCodeStyles.root).className, h.props.className)
      .children(
        h.div
          .class(stylex.props(streamingCodeStyles.header).className)
          .children(
            h.div
              .class(stylex.props(streamingCodeStyles.title).className)
              .children(
                h.span
                  .class(stylex.props(streamingCodeStyles.filename).className)
                  .children(h.props.filename),
                h.span
                  .class(stylex.props(streamingCodeStyles.language).className)
                  .children(h.props.language),
                h.span
                  .attr('role', 'status')
                  .class(stylex.props(streamingCodeStyles.status).className)
                  .children(StreamingCodeState.codeStatus(model, h.props)),
              ),
            h.div
              .class(stylex.props(streamingCodeStyles.controls).className)
              .children(
                !reducedMotion &&
                  control('Replay', StreamingCodeState.StreamingCodeMessage.Replayed()),
                !reducedMotion &&
                  control(
                    model.paused ? 'Resume' : 'Pause',
                    StreamingCodeState.StreamingCodeMessage.PauseToggled(),
                  ),
                !reducedMotion &&
                  control('Step', StreamingCodeState.StreamingCodeMessage.Stepped()),
                control(
                  model.copied ? 'Copied' : 'Copy code',
                  StreamingCodeState.StreamingCodeMessage.CopyPressed(),
                ),
              ),
          ),
        h.div.class(stylex.props(streamingCodeStyles.body).className).children(
          lines.slice(0, shown).map((line, index) =>
            h.div
              .key(`line-${index}`)
              .attr('data-line', String(index + 1))
              .class(
                stylex.props(streamingCodeStyles.line, !reducedMotion && streamingMotion.reveal)
                  .className,
              )
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(streamingCodeStyles.lineNumber).className)
                  .children(String(index + 1)),
                h.span.class(stylex.props(streamingCodeStyles.lineText).className).children(
                  line.map((token, at) =>
                    h.span
                      .key(`token-${at}`)
                      .class(
                        stylex.props(streamingCodeStyles[StreamingCodeState.toneOf(token.c)])
                          .className,
                      )
                      .children(token.t),
                  ),
                  index === shown - 1 &&
                    streaming &&
                    h.span
                      .attr('aria-hidden', 'true')
                      .attr('data-cursor', 'true')
                      .class(
                        stylex.props(
                          streamingCodeStyles.cursor,
                          streamingMotion.cursor,
                          streamingMotion.inline,
                        ).className,
                      ),
                ),
              ),
          ),
        ),
      );
  },
});

export const streamingCode = <M>(h: Html.H<M>, options: StreamingCodeOptions<M> = {}) => {
  const lines = options.lines ?? StreamingCodeState.DEFAULT_CODE_LINES;
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      filename: options.filename ?? 'churn-batch.ts',
      language: options.language ?? 'TypeScript',
      lines,
      raw: options.raw ?? StreamingCodeState.rawOf(lines),
      startMs: options.startMs ?? 400,
      lineMs: options.lineMs ?? 240,
      holdMs: options.holdMs ?? 3200,
      loop: options.loop ?? true,
      autoplay: options.autoplay ?? true,
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      writeText: options.writeText ?? writeWebClipboard,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { Copied: () => options.onCopy?.() },
  });
};
