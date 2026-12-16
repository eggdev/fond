import { color, radius, space, text } from '@repo/design-system/ui/tokens.stylex';
import { ixIconMorph } from '@repo/design-system/ui/web/ix-icon-morph';
import { ixStreamingText } from '@repo/design-system/ui/web/ix-streaming-text';
import { ixTextReveal } from '@repo/design-system/ui/web/ix-text-reveal';
import * as IxTypingIndicator from '@repo/design-system/ui/web/ix-typing-indicator';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 105)',
    maxWidth: '100%',
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[3],
  },
  card: {
    padding: space[4],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  slot: {
    display: 'flex',
    alignItems: 'center',
    minHeight: space[12],
  },
  note: {
    margin: 0,
    color: color.fgMuted,
    fontSize: text.caption,
  },
});

const firstStream =
  'Start with the walkthrough list. Check every key, light and sign before the doors open, then give each task one named owner.\nUpdate the list as items close.';
const secondStream = 'Paused until someone asks for the rest of the answer.';

const StreamDemoMessage = UiSchema.TaggedEnum({ Finished: {} });

const StreamingDemo = Html.component({
  name: 'GalleryIxStreamingText',
  model: Schema.Struct({ finished: Schema.Number }),
  message: StreamDemoMessage,
}).make({
  init: () => ({ finished: 0 }),
  update: { Finished: ($) => $.evolve({ finished: $.model.finished + 1 }) },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
      ixStreamingText(h, {
        key: 'answer',
        text: firstStream,
        label: 'Checklist answer',
        onDone: () => StreamDemoMessage.Finished(),
      }),
      ixStreamingText(h, {
        key: 'waiting',
        text: secondStream,
        label: 'Waiting answer',
        autoStart: false,
      }),
      h.p
        .key('count')
        .class(stylex.props(layout.note).className)
        .children(`Finished streams: ${model.finished}`),
    ),
});

function iconMorphDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.stack).className).children(
    h.div
      .key('icons')
      .class(stylex.props(layout.row).className)
      .children(
        ixIconMorph(h, { key: 'menu', preset: 'menu-close', semantics: 'pressed' }),
        ixIconMorph(h, { key: 'play', preset: 'play-pause', semantics: 'pressed' }),
        ixIconMorph(h, { key: 'plus', preset: 'plus-minus' }),
        ixIconMorph(h, { key: 'check', preset: 'check-close' }),
      ),
    h.div
      .key('labels')
      .class(stylex.props(layout.row).className)
      .children(
        ixIconMorph(h, {
          key: 'menu-label',
          preset: 'menu-close',
          showLabel: true,
          semantics: 'expanded',
        }),
        ixIconMorph(h, {
          key: 'play-label',
          preset: 'play-pause',
          showLabel: true,
          defaultActive: true,
        }),
        ixIconMorph(h, { key: 'disabled', preset: 'plus-minus', disabled: true }),
      ),
  );
}

function textRevealDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.stack).className).children(
    h.div
      .key('words')
      .class(stylex.props(layout.card).className)
      .children(
        ixTextReveal(h, {
          key: 'words',
          text: 'A calm, well lit lobby greets every visitor at the door.',
          startOnView: false,
          showReplay: true,
          replayLabel: 'Replay words',
        }),
      ),
    h.div
      .key('chars')
      .class(stylex.props(layout.card).className)
      .children(
        ixTextReveal(h, {
          key: 'chars',
          text: 'Quiet hours begin at ten',
          by: 'character',
          stagger: 0.04,
          startOnView: false,
          showReplay: true,
          replayLabel: 'Replay characters',
        }),
      ),
  );
}

function typingIndicatorDemo<M>(h: Html.H<M>) {
  return IxTypingIndicator.ixTypingPresence(h, {
    key: 'presence',
    view: (api) =>
      h.div.class(stylex.props(layout.stack).className).children(
        h.div
          .key('slot')
          .class(stylex.props(layout.slot).className)
          .children(
            IxTypingIndicator.ixTypingIndicator(h, {
              key: 'typing',
              typists: api.typists,
              sending: api.sending,
              announceAfter: 50,
            }),
          ),
        h.div
          .key('controls')
          .class(stylex.props(layout.row).className)
          .children(
            api.pingButton('Ada types', 'Ada'),
            api.pingButton('Ben types', 'Ben'),
            api.pingButton('Cleo types', 'Cleo'),
            api.sendButton('Ada sends', 'Ada'),
            api.clearButton('Ben stops', 'Ben'),
            api.resetButton('Reset'),
          ),
      ),
  });
}

export function galleryIxText<M>(h: Html.H<M>) {
  return {
    'ix-icon-morph': () => iconMorphDemo(h),
    'ix-streaming-text': () => StreamingDemo(h, { key: 'gallery-ix-streaming-text' }),
    'ix-text-reveal': () => textRevealDemo(h),
    'ix-typing-indicator': () => typingIndicatorDemo(h),
  };
}
