import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { streamingText as streamingTextStyles } from '@repo/design-system/ui/native/styles/streaming-text';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { StreamingTextOptions } from '@repo/design-system/ui/streaming-text-options';
import * as StreamingTextState from '@repo/design-system/ui/streaming-text-state';

const Control = Native.component({
  name: 'StreamingText',
  props: StreamingTextState.StreamingTextProps,
  model: StreamingTextState.StreamingTextModel,
  message: StreamingTextState.StreamingTextMessage,
  events: StreamingTextState.StreamingTextEvents,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => StreamingTextState.initialTextModel($.props),
  update: {
    Ticked: ($, { from }) =>
      from === $.model.count
        ? $.evolve({
            count: StreamingTextState.nextWordCount(
              $.model.count,
              StreamingTextState.wordsOf($.props).length,
            ),
          })
        : $.model,
    Replayed: ($) => $.evolve(StreamingTextState.textReduce($.model, $.props, 'Replayed')),
    PauseToggled: ($) => $.evolve(StreamingTextState.textReduce($.model, $.props, 'PauseToggled')),
    Stepped: ($) => $.evolve(StreamingTextState.textReduce($.model, $.props, 'Stepped')),
    SourcesToggled: ($) => $.evolve({ sourcesOpen: !$.model.sourcesOpen }),
    FollowedUp: ($, { item }) => $.emit(StreamingTextState.StreamingTextEvents.FollowUp({ item })),
    CopyPressed: ($) =>
      $.emit(StreamingTextState.StreamingTextEvents.Copied()).run(
        StreamingTextState.writeText.make({
          value: StreamingTextState.plainText(StreamingTextState.wordsOf($.props)),
          writeText: $.props.writeText,
        }),
      ),
    CopySucceeded: ($) => $.evolve({ copied: true, generation: $.model.generation + 1 }),
    CopyFailed: ($) => $.model,
    CopyReset: ($, { generation }) =>
      generation === $.model.generation ? $.evolve({ copied: false }) : $.model,
  },
  subscriptions: ({ model, props }) => StreamingTextState.textSubscriptions(model, props),
  view: (h, model) => {
    const s = streamingTextStyles(h.reads.theme);
    const { reducedMotion, citeAfterWord, sources, followUps } = h.props;
    const words = StreamingTextState.wordsOf(h.props);
    const shown = StreamingTextState.visibleWords(model, h.props);
    const done = StreamingTextState.textDone(model, h.props);
    const control = (label: string, onPress: typeof StreamingTextState.StreamingTextMessage.Type) =>
      button(h, { label, variant: 'ghost', size: 'sm', onPress });
    const root = h.view.prop('accessibilityLabel', 'Streaming answer').style(s.root.view);
    return (
      h.props.className === undefined ? root : root.prop('className', h.props.className)
    ).children(
      h.view
        .style(s.header.view)
        .children(
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style(s.status.text)
            .children(StreamingTextState.textStatus(model, h.props)),
          h.view
            .style(s.controls.view)
            .children(
              !reducedMotion &&
                control('Replay', StreamingTextState.StreamingTextMessage.Replayed()),
              !reducedMotion &&
                control(
                  model.paused ? 'Resume' : 'Pause',
                  StreamingTextState.StreamingTextMessage.PauseToggled(),
                ),
              !reducedMotion && control('Step', StreamingTextState.StreamingTextMessage.Stepped()),
            ),
        ),
      h.view.style(s.answer.view).children(
        words.slice(0, shown).map((word, index) =>
          h.text
            .key(`word-${index}`)
            .style({
              ...s.word.text,
              ...(word.kind === 'bold' && s.bold.text),
              ...(word.kind === 'code' && { ...s.code.text, ...s.code.view }),
            })
            .children(word.text),
        ),
        citeAfterWord > 0 &&
          shown >= citeAfterWord &&
          sources.length > 0 &&
          h.text
            .prop('accessibilityLabel', `Source: ${sources[0]?.name ?? ''}`)
            .style({ ...s.cite.text, ...s.cite.view })
            .children('1'),
        !done &&
          h.view
            .prop('accessibilityElementsHidden', true)
            .prop('testID', 'streaming-cursor')
            .style(s.cursor.view),
      ),
      done &&
        h.view
          .style(s.actions.view)
          .children(
            control(
              model.copied ? 'Copied' : 'Copy',
              StreamingTextState.StreamingTextMessage.CopyPressed(),
            ),
            control('Regenerate', StreamingTextState.StreamingTextMessage.Replayed()),
            control(
              StreamingTextState.sourceLabel(h.props.totalSources),
              StreamingTextState.StreamingTextMessage.SourcesToggled(),
            ).prop('accessibilityState', { expanded: model.sourcesOpen }),
          ),
      done &&
        model.sourcesOpen &&
        h.view.style(s.section.view).children(
          h.view.style(s.chips.view).children(
            sources.map((source) =>
              h.view
                .key(source.host)
                .style(s.source.view)
                .children(
                  h.view
                    .style(s.mark.view)
                    .children(h.text.style(s.mark.text).children(source.name.charAt(0))),
                  h.text.style(s.sourceName.text).children(source.name),
                  h.text.style(s.sourceHost.text).children(source.host),
                ),
            ),
          ),
        ),
      done &&
        followUps.length > 0 &&
        h.view
          .style(s.section.view)
          .children(
            h.text.style(s.sectionLabel.text).children('Follow-ups'),
            h.view
              .style(s.chips.view)
              .children(
                followUps.map((item) =>
                  control(item, StreamingTextState.StreamingTextMessage.FollowedUp({ item })).key(
                    item,
                  ),
                ),
              ),
          ),
    );
  },
});

export const streamingText = <M>(h: ThemedH<M>, options: StreamingTextOptions<M> = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text ?? StreamingTextState.DEFAULT_TEXT,
      sources: options.sources ?? StreamingTextState.DEFAULT_SOURCES,
      totalSources: options.totalSources ?? options.sources?.length ?? 10,
      followUps: options.followUps ?? StreamingTextState.DEFAULT_FOLLOW_UPS,
      citeAfterWord: options.citeAfterWord ?? 19,
      wordMs: options.wordMs ?? 80,
      holdMs: options.holdMs ?? 3400,
      loop: options.loop ?? true,
      autoplay: options.autoplay ?? true,
      reducedMotion: options.reducedMotion ?? false,
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      FollowUp: ({ item }) => options.onFollowUp?.(item),
      Copied: () => options.onCopy?.(),
    },
  });
