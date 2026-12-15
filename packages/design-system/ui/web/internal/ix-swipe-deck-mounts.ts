import * as IxSwipeDeckState from '@repo/design-system/ui/ix-swipe-deck-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

export const swipeDeckKeys = Mount.makeStream(
  'IxSwipeDeckKeys',
  { args: { done: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof IxSwipeDeckState.ixSwipeDeckMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let args = first;
        const abort = new AbortController();
        node.addEventListener(
          'keydown',
          (event) => {
            if (event.target !== node) {
              return;
            }
            if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !args.done) {
              event.preventDefault();
              const choice = event.key === 'ArrowRight' ? 'right' : 'left';
              Queue.offerUnsafe(queue, IxSwipeDeckState.ixSwipeDeckMessage.Decide({ choice }));
            } else if (event.key === 'Backspace' || event.key === 'Delete') {
              event.preventDefault();
              Queue.offerUnsafe(queue, IxSwipeDeckState.ixSwipeDeckMessage.Undo());
            } else if (event.key === 'Escape') {
              Queue.offerUnsafe(queue, IxSwipeDeckState.ixSwipeDeckMessage.Clear());
            }
          },
          { signal: abort.signal },
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              args = next;
            }),
          ),
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
      }),
    ),
);

export const swipeCardDrag = Mount.makeStream(
  'IxSwipeDeckCardDrag',
  { args: { active: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof IxSwipeDeckState.ixSwipeDeckMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const doc = node.ownerDocument;
        let args = first;
        const abort = new AbortController();
        const opts = { signal: abort.signal };
        let press: { id: number; x: number; y: number; at: number; dragging: boolean } | undefined;

        node.addEventListener(
          'pointerdown',
          (event) => {
            if (!args.active || !event.isPrimary || event.button !== 0 || press !== undefined) {
              return;
            }
            press = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              at: event.timeStamp,
              dragging: false,
            };
          },
          opts,
        );
        doc.addEventListener(
          'pointermove',
          (event) => {
            if (press === undefined || press.id !== event.pointerId) {
              return;
            }
            const dx = event.clientX - press.x;
            const dy = event.clientY - press.y;
            if (!press.dragging) {
              const threshold = event.pointerType === 'touch' ? 10 : 4;
              if (Math.abs(dy) > Math.max(threshold, Math.abs(dx))) {
                press = undefined;
                return;
              }
              if (Math.abs(dx) < threshold) {
                return;
              }
              press.dragging = true;
              node.setPointerCapture(event.pointerId);
            }
            if (event.cancelable) {
              event.preventDefault();
            }
            Queue.offerUnsafe(queue, IxSwipeDeckState.ixSwipeDeckMessage.DragMoved({ dx }));
          },
          { ...opts, passive: false },
        );
        doc.addEventListener(
          'pointerup',
          (event) => {
            if (press === undefined || press.id !== event.pointerId) {
              return;
            }
            if (press.dragging) {
              const dx = event.clientX - press.x;
              const dt = Math.max(1, event.timeStamp - press.at);
              Queue.offerUnsafe(
                queue,
                IxSwipeDeckState.ixSwipeDeckMessage.DragReleased({ dx, vx: dx / dt }),
              );
            }
            press = undefined;
          },
          opts,
        );
        doc.addEventListener(
          'pointercancel',
          (event) => {
            if (press !== undefined && press.id === event.pointerId) {
              press = undefined;
              Queue.offerUnsafe(queue, IxSwipeDeckState.ixSwipeDeckMessage.Clear());
            }
          },
          opts,
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              args = next;
            }),
          ),
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
      }),
    ),
);
