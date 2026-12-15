import * as BlockSupportConversationData from '@repo/design-system/ui/block-support-conversation-data';
import * as BlockSupportConversationState from '@repo/design-system/ui/block-support-conversation-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Keeps a scroll container at its bottom whenever `count` changes. */
export const stickToBottom = Mount.make(
  'BlockSupportConversationStick',
  { args: { count: Schema.Number } },
  (node: unknown, _first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const scroll = (smooth: boolean) => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        requestAnimationFrame(() => {
          node.scrollTo({
            top: node.scrollHeight,
            behavior: !smooth || reduce ? 'auto' : 'smooth',
          });
        });
      };
      scroll(false);
      yield* Stream.runForEach(changes, () => Effect.sync(() => scroll(true)));
    }).pipe(Effect.as(Component.noop)),
);

/** Enter sends when enabled (without Shift/Ctrl/Meta or active IME composition). */
export const enterToSend = Mount.makeStream(
  'BlockSupportConversationEnter',
  { args: { enabled: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockSupportConversationState.BlockSupportConversationMessage.Type>(
      (queue) =>
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return;
          }
          let { enabled } = first;
          const abort = new AbortController();
          node.addEventListener(
            'keydown',
            (event: KeyboardEvent) => {
              if (
                event.key !== 'Enter' ||
                event.shiftKey ||
                event.isComposing ||
                event.metaKey ||
                event.ctrlKey
              ) {
                return;
              }
              event.preventDefault();
              if (enabled) {
                Queue.offerUnsafe(
                  queue,
                  BlockSupportConversationState.BlockSupportConversationMessage.Sent(),
                );
              }
            },
            { signal: abort.signal },
          );
          yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
          yield* Stream.runForEach(changes, ({ enabled: nextEnabled }) =>
            Effect.sync(() => {
              enabled = nextEnabled;
            }),
          );
        }),
    ),
);

/** File input picker: creates object URLs for chosen images and revokes unused ones. */
export const imagePicker = Mount.makeStream(
  'BlockSupportConversationPicker',
  { args: { url: Schema.String, keep: Schema.String } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockSupportConversationState.BlockSupportConversationMessage.Type>(
      (queue) =>
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return;
          }
          const created = new Set<string>();
          let shown = first.url;
          let keep = new Set<string>(first.keep === '' ? [] : first.keep.split('\n'));
          const abort = new AbortController();

          const revoke = (url: string) => {
            if (url !== '' && created.delete(url)) {
              URL.revokeObjectURL(url);
            }
          };

          node.addEventListener(
            'change',
            (event: Event) => {
              const input = event.target;
              if (!(input instanceof HTMLInputElement) || input.type !== 'file') {
                return;
              }
              const file = input.files?.[0];
              input.value = '';
              if (file === undefined) {
                return;
              }
              if (!file.type.startsWith('image/')) {
                Queue.offerUnsafe(
                  queue,
                  BlockSupportConversationState.BlockSupportConversationMessage.RejectedFile({
                    reason: 'Pick a picture: a PNG, JPG, GIF or WebP file.',
                  }),
                );
                return;
              }
              if (file.size > BlockSupportConversationData.MAX_IMAGE) {
                Queue.offerUnsafe(
                  queue,
                  BlockSupportConversationState.BlockSupportConversationMessage.RejectedFile({
                    reason: 'That picture is over 5 MB. Pick a smaller one.',
                  }),
                );
                return;
              }
              const url = URL.createObjectURL(file);
              created.add(url);
              Queue.offerUnsafe(
                queue,
                BlockSupportConversationState.BlockSupportConversationMessage.PickedFile({
                  name: file.name,
                  size: file.size,
                  url,
                }),
              );
            },
            { signal: abort.signal },
          );

          yield* Effect.addFinalizer(() =>
            Effect.sync(() => {
              abort.abort();
              for (const url of created) {
                URL.revokeObjectURL(url);
              }
              created.clear();
            }),
          );

          yield* Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              keep = new Set(next.keep === '' ? [] : next.keep.split('\n'));
              if (shown !== '' && next.url !== shown && !keep.has(shown)) {
                revoke(shown);
              }
              shown = next.url;
            }),
          );
        }),
    ),
);
