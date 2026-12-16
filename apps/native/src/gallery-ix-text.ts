import * as Native from '@effect/ui-native/Native';
import { ixIconMorph } from '@repo/design-system/ui/native/ix-icon-morph';
import { ixStreamingText } from '@repo/design-system/ui/native/ix-streaming-text';
import { ixTextReveal } from '@repo/design-system/ui/native/ix-text-reveal';
import * as IxTypingIndicator from '@repo/design-system/ui/native/ix-typing-indicator';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

const firstStream =
  'Start with the walkthrough list. Check every key, light and sign before the doors open, then give each task one named owner.\nUpdate the list as items close.';
const secondStream = 'Paused until someone asks for the rest of the answer.';

const StreamDemoMessage = UiSchema.TaggedEnum({ Finished: {} });

const StreamingDemo = Native.component({
  name: 'GalleryIxStreamingText',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ finished: Schema.Number }),
  message: StreamDemoMessage,
}).make({
  init: () => ({ finished: 0 }),
  update: { Finished: ($) => $.evolve({ finished: $.model.finished + 1 }) },
  view: (h, model) =>
    h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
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
      h.text
        .key('count')
        .style({ color: h.reads.theme.fgMuted, fontSize: 13 })
        .children(`Finished streams: ${model.finished}`),
    ),
});

function iconMorphDemo<M>(h: ThemedH<M>) {
  return h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
    h.view
      .key('icons')
      .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
      .children(
        ixIconMorph(h, { key: 'menu', preset: 'menu-close', semantics: 'pressed' }),
        ixIconMorph(h, { key: 'play', preset: 'play-pause', semantics: 'pressed' }),
        ixIconMorph(h, { key: 'plus', preset: 'plus-minus' }),
        ixIconMorph(h, { key: 'check', preset: 'check-close' }),
      ),
    h.view
      .key('labels')
      .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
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

function textRevealDemo<M>(h: ThemedH<M>) {
  const card = {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: h.reads.theme.line,
    backgroundColor: h.reads.theme.surface,
  };
  return h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
    h.view
      .key('words')
      .style(card)
      .children(
        ixTextReveal(h, {
          key: 'words',
          text: 'A calm, well lit lobby greets every visitor at the door.',
          startOnView: false,
          showReplay: true,
          replayLabel: 'Replay words',
        }),
      ),
    h.view
      .key('chars')
      .style(card)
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

function typingIndicatorDemo<M>(h: ThemedH<M>) {
  return IxTypingIndicator.ixTypingPresence<M, Component.Shared<'NativeThemeProvider'>>(h, {
    key: 'presence',
    view: (api) =>
      h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
        h.view
          .key('slot')
          .style({ minHeight: 48, justifyContent: 'center' })
          .children(
            IxTypingIndicator.ixTypingIndicator(h, {
              key: 'typing',
              typists: api.typists,
              sending: api.sending,
              announceAfter: 50,
            }),
          ),
        h.view
          .key('controls')
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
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

export function galleryIxText<M>(h: ThemedH<M>) {
  return {
    'ix-icon-morph': () => iconMorphDemo(h),
    'ix-streaming-text': () => StreamingDemo(h, { key: 'gallery-ix-streaming-text' }),
    'ix-text-reveal': () => textRevealDemo(h),
    'ix-typing-indicator': () => typingIndicatorDemo(h),
  };
}
