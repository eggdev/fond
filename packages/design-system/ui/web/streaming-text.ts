import type { StreamingTextOptions } from '@repo/design-system/ui/streaming-text-options';
import * as StreamingTextState from '@repo/design-system/ui/streaming-text-state';
import { streamingText as streamingTextStyles } from '@repo/design-system/ui/styles/streaming-text';
import { button } from '@repo/design-system/ui/web/button';
import { streamingMotion } from '@repo/design-system/ui/web/internal/streaming.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const writeWebClipboard = (value: string) => navigator.clipboard.writeText(value);
/** The system setting, read when the component is made. */
const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const Control = Html.component({
  name: 'StreamingText',
  props: StreamingTextState.StreamingTextProps,
  model: StreamingTextState.StreamingTextModel,
  message: StreamingTextState.StreamingTextMessage,
  events: StreamingTextState.StreamingTextEvents,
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
    const { reducedMotion, citeAfterWord, sources, followUps } = h.props;
    const words = StreamingTextState.wordsOf(h.props);
    const shown = StreamingTextState.visibleWords(model, h.props);
    const done = StreamingTextState.textDone(model, h.props);
    const reveal = !reducedMotion && streamingMotion.reveal;
    const control = (label: string, onPress: typeof StreamingTextState.StreamingTextMessage.Type) =>
      button(h, { label, variant: 'ghost', size: 'sm', onPress });
    const chips = (
      items: View.Children<typeof StreamingTextState.StreamingTextMessage.Type, never>,
    ) => h.div.class(stylex.props(streamingTextStyles.chips).className).children(items);
    return h.div
      .attr('role', 'group')
      .attr('aria-label', 'Streaming answer')
      .class(stylex.props(streamingTextStyles.root).className, h.props.className)
      .children(
        h.div
          .class(stylex.props(streamingTextStyles.header).className)
          .children(
            h.span
              .attr('role', 'status')
              .class(stylex.props(streamingTextStyles.status).className)
              .children(StreamingTextState.textStatus(model, h.props)),
            h.div
              .class(stylex.props(streamingTextStyles.controls).className)
              .children(
                !reducedMotion &&
                  control('Replay', StreamingTextState.StreamingTextMessage.Replayed()),
                !reducedMotion &&
                  control(
                    model.paused ? 'Resume' : 'Pause',
                    StreamingTextState.StreamingTextMessage.PauseToggled(),
                  ),
                !reducedMotion &&
                  control('Step', StreamingTextState.StreamingTextMessage.Stepped()),
              ),
          ),
        h.p
          .class(stylex.props(streamingTextStyles.answer, streamingMotion.prose).className)
          .children(
            words.slice(0, shown).map((word, index) =>
              h.span
                .key(`word-${index}`)
                .class(
                  stylex.props(
                    streamingTextStyles.word,
                    word.kind === 'bold' && streamingTextStyles.bold,
                    word.kind === 'code' && streamingTextStyles.code,
                    reveal,
                  ).className,
                )
                .children(`${word.text} `),
            ),
            citeAfterWord > 0 &&
              shown >= citeAfterWord &&
              sources.length > 0 &&
              h.span
                .attr('data-cite', 'true')
                .attr('aria-label', `Source: ${sources[0]?.name ?? ''}`)
                .class(stylex.props(streamingTextStyles.cite, reveal).className)
                .children('1'),
            !done &&
              h.span
                .attr('aria-hidden', 'true')
                .attr('data-cursor', 'true')
                .class(
                  stylex.props(
                    streamingTextStyles.cursor,
                    streamingMotion.cursor,
                    streamingMotion.inline,
                  ).className,
                ),
          ),
        done &&
          h.div
            .class(stylex.props(streamingTextStyles.actions).className)
            .children(
              control(
                model.copied ? 'Copied' : 'Copy',
                StreamingTextState.StreamingTextMessage.CopyPressed(),
              ),
              control('Regenerate', StreamingTextState.StreamingTextMessage.Replayed()),
              control(
                StreamingTextState.sourceLabel(h.props.totalSources),
                StreamingTextState.StreamingTextMessage.SourcesToggled(),
              ).attr('aria-expanded', model.sourcesOpen ? 'true' : 'false'),
            ),
        done &&
          model.sourcesOpen &&
          h.div.class(stylex.props(streamingTextStyles.section).className).children(
            chips(
              sources.map((source) =>
                h.a
                  .key(source.host)
                  .attr('href', source.href ?? `https://${source.host}`)
                  .attr('target', '_blank')
                  .attr('rel', 'noreferrer')
                  .class(stylex.props(streamingTextStyles.source, streamingMotion.link).className)
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(stylex.props(streamingTextStyles.mark).className)
                      .children(source.name.charAt(0)),
                    h.span
                      .class(stylex.props(streamingTextStyles.sourceName).className)
                      .children(source.name),
                    h.span
                      .class(stylex.props(streamingTextStyles.sourceHost).className)
                      .children(source.host),
                  ),
              ),
            ),
          ),
        done &&
          followUps.length > 0 &&
          h.div
            .class(stylex.props(streamingTextStyles.section).className)
            .children(
              h.span
                .class(stylex.props(streamingTextStyles.sectionLabel).className)
                .children('Follow-ups'),
              chips(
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

export const streamingText = <M>(h: Html.H<M>, options: StreamingTextOptions<M> = {}) =>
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
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      writeText: options.writeText ?? writeWebClipboard,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      FollowUp: ({ item }) => options.onFollowUp?.(item),
      Copied: () => options.onCopy?.(),
    },
  });
