import * as BlockAiSidePanelState from '@repo/design-system/ui/block-ai-side-panel-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Reports the passage of the page that is selected, by mouse or by keyboard, and none when the selection collapses inside it. */
export const selectionWatcher = Mount.makeStream(
  'BlockAiSidePanelSelection',
  { args: {} },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof BlockAiSidePanelState.PanelMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const onChange = () => {
          const sel = window.getSelection();
          if (sel === null) {
            return;
          }
          const inside = node.contains(sel.anchorNode);
          if (!sel.isCollapsed && inside && node.contains(sel.focusNode)) {
            Queue.offerUnsafe(
              queue,
              BlockAiSidePanelState.PanelMessage.Selected({
                text: sel.toString().replaceAll(/\s+/gu, ' ').trim(),
              }),
            );
          } else if (sel.isCollapsed && inside) {
            Queue.offerUnsafe(queue, BlockAiSidePanelState.PanelMessage.Selected({ text: '' }));
          }
        };
        document.addEventListener('selectionchange', onChange, { signal: abort.signal });
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runDrain(changes);
      }),
    ),
);

/** Scrolls the log to its end whenever `count` changes: at once the first time, smoothly after, and at once when the person wants less motion. */
export const stickToBottom = Mount.make(
  'BlockAiSidePanelStick',
  { args: { count: Schema.Number } },
  (node: unknown, _first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const scroll = (smooth: boolean) =>
        requestAnimationFrame(() => {
          const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          node.scrollTo({ top: node.scrollHeight, behavior: smooth && !still ? 'smooth' : 'auto' });
        });
      scroll(false);
      yield* Stream.runForEach(changes, () => Effect.sync(() => scroll(true)));
    }).pipe(Effect.as(Component.noop)),
);
