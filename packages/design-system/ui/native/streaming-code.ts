import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { streamingCode as streamingCodeStyles } from '@repo/design-system/ui/native/styles/streaming-code';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { StreamingCodeOptions } from '@repo/design-system/ui/streaming-code-options';
import * as StreamingCodeState from '@repo/design-system/ui/streaming-code-state';

const Control = Native.component({
  name: 'StreamingCode',
  props: StreamingCodeState.StreamingCodeProps,
  model: StreamingCodeState.StreamingCodeModel,
  message: StreamingCodeState.StreamingCodeMessage,
  events: StreamingCodeState.StreamingCodeEvents,
  reads: Theme.nativeThemeReads,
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
    const s = streamingCodeStyles(h.reads.theme);
    const { lines, reducedMotion } = h.props;
    const shown = StreamingCodeState.visibleLines(model, h.props);
    const streaming = shown < lines.length;
    const control = (label: string, onPress: typeof StreamingCodeState.StreamingCodeMessage.Type) =>
      button(h, { label, variant: 'ghost', size: 'sm', onPress });
    const root = h.view
      .prop('accessibilityRole', 'summary')
      .prop('accessibilityLabel', h.props.filename)
      .style(s.root.view);
    return (
      h.props.className === undefined ? root : root.prop('className', h.props.className)
    ).children(
      h.view
        .style(s.header.view)
        .children(
          h.view
            .style(s.title.view)
            .children(
              h.text.style(s.filename.text).children(h.props.filename),
              h.text.style(s.language.text).children(h.props.language),
              h.text
                .prop('accessibilityLiveRegion', 'polite')
                .style(s.status.text)
                .children(StreamingCodeState.codeStatus(model, h.props)),
            ),
          h.view
            .style(s.controls.view)
            .children(
              !reducedMotion &&
                control('Replay', StreamingCodeState.StreamingCodeMessage.Replayed()),
              !reducedMotion &&
                control(
                  model.paused ? 'Resume' : 'Pause',
                  StreamingCodeState.StreamingCodeMessage.PauseToggled(),
                ),
              !reducedMotion && control('Step', StreamingCodeState.StreamingCodeMessage.Stepped()),
              control(
                model.copied ? 'Copied' : 'Copy code',
                StreamingCodeState.StreamingCodeMessage.CopyPressed(),
              ),
            ),
        ),
      h.view.style(s.body.view).children(
        lines.slice(0, shown).map((line, index) =>
          h.view
            .key(`line-${index}`)
            .style(s.line.view)
            .children(
              h.text.style(s.lineNumber.text).children(String(index + 1)),
              h.text
                .style(s.lineText.text)
                .children(
                  line.map((token, at) =>
                    h.text
                      .key(`token-${at}`)
                      .style(s[StreamingCodeState.toneOf(token.c)].text)
                      .children(token.t),
                  ),
                ),
              index === shown - 1 &&
                streaming &&
                h.view
                  .prop('accessibilityElementsHidden', true)
                  .prop('testID', 'streaming-cursor')
                  .style(s.cursor.view),
            ),
        ),
      ),
    );
  },
});

export const streamingCode = <M>(h: ThemedH<M>, options: StreamingCodeOptions<M> = {}) => {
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
      reducedMotion: options.reducedMotion ?? false,
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { Copied: () => options.onCopy?.() },
  });
};
