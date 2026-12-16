import * as BlockSupportWidgetState from '@repo/design-system/ui/block-support-widget-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Moves focus to `[data-focus="<target>"]` inside the node when `seq` changes. */
export const focusMover = Mount.make(
  'BlockSupportWidgetFocusMover',
  { args: { seq: Schema.Number, target: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let seen = first.seq;
      const move = (seq: number, target: string) => {
        if (seq === seen || target === '') {
          return;
        }
        seen = seq;
        requestAnimationFrame(() => {
          for (const item of node.querySelectorAll<HTMLElement>('[data-focus]')) {
            if (item.dataset['focus'] === target) {
              item.focus();
              return;
            }
          }
        });
      };
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => move(next.seq, next.target)));
    }).pipe(Effect.as(Component.noop)),
);

/** Keeps a scroll container at its bottom whenever `count` changes. */
export const stickToBottom = Mount.make(
  'BlockSupportWidgetStickToBottom',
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

/** Scrolls back to the top each time `view` changes. */
export const scrollTopOnChange = Mount.make(
  'BlockSupportWidgetScrollTop',
  { args: { view: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let current = first.view;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.view !== current) {
            current = next.view;
            node.scrollTop = 0;
          }
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);

/** Enter sends when enabled (without Shift/Ctrl/Meta or active IME composition). */
export const enterToSend = Mount.makeStream(
  'BlockSupportWidgetEnterToSend',
  { args: { enabled: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockSupportWidgetState.BlockSupportWidgetMessage.Type>((queue) =>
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
                BlockSupportWidgetState.BlockSupportWidgetMessage.ChatSent(),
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
