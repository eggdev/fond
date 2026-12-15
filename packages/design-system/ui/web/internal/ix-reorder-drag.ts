import * as IxReorderListState from '@repo/design-system/ui/ix-reorder-list-state';
import type { IxReorderListMessage } from '@repo/design-system/ui/ix-reorder-list-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function findRow(node: HTMLElement, target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  if (target.closest('button, a, input, textarea, select')) {
    return null;
  }
  const row = target.closest('[data-slot="reorder-item"]');
  return row instanceof HTMLElement && node.contains(row) ? row : null;
}

function clearStyle(el: HTMLElement) {
  el.style.transform = '';
  el.style.zIndex = '';
}

export const ixReorderDrag = Mount.makeStream(
  'IxReorderDrag',
  {
    args: {
      ids: Schema.Array(Schema.String),
      grabbed: Schema.NullOr(Schema.String),
      disabled: Schema.Boolean,
    },
  },
  (node: unknown, args, changes) =>
    Stream.callback<IxReorderListMessage>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let current = args;
        let held = args.grabbed;
        let drag: {
          readonly id: string;
          readonly el: HTMLElement;
          startY: number;
          active: boolean;
        } | null = null;

        const rows = () => [...node.querySelectorAll<HTMLElement>('[data-slot="reorder-item"]')];

        const onPointerMove = (event: PointerEvent) => {
          if (!drag) {
            return;
          }
          const dy = event.clientY - drag.startY;
          if (!drag.active) {
            if (Math.abs(dy) < 5) {
              return;
            }
            drag.active = true;
            Queue.offerUnsafe(
              queue,
              IxReorderListState.ixReorderListMessage.DragStarted({ id: drag.id }),
            );
          }
          if (!isReducedMotion()) {
            drag.el.style.transform = `translate3d(0, ${dy}px, 0)`;
            drag.el.style.zIndex = '20';
          }
          const list = rows();
          const currentIndex = current.ids.indexOf(drag.id);
          if (currentIndex === -1) {
            return;
          }
          const neighborIndex = dy > 0 ? currentIndex + 1 : currentIndex - 1;
          const neighbor = list[neighborIndex];
          if (!neighbor) {
            return;
          }
          const rect = neighbor.getBoundingClientRect();
          const midpoint = rect.top + rect.height / 2;
          const crossed = dy > 0 ? event.clientY > midpoint : event.clientY < midpoint;
          if (crossed) {
            const nextIds = IxReorderListState.moveReorderItem(
              current.ids,
              currentIndex,
              neighborIndex,
            );
            current = { ...current, ids: nextIds };
            drag.startY = event.clientY;
            clearStyle(drag.el);
            Queue.offerUnsafe(
              queue,
              IxReorderListState.ixReorderListMessage.Swapped({ ids: nextIds }),
            );
          }
        };

        const endDrag = () => {
          if (!drag) {
            return;
          }
          const finished = drag;
          drag = null;
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', endDrag);
          window.removeEventListener('pointercancel', endDrag);
          clearStyle(finished.el);
          if (finished.active) {
            Queue.offerUnsafe(
              queue,
              IxReorderListState.ixReorderListMessage.DragEnded({ id: finished.id }),
            );
          }
        };

        const onPointerDown = (event: PointerEvent) => {
          if (current.disabled || event.button !== 0 || drag !== null) {
            return;
          }
          const row = findRow(node, event.target);
          const id = row?.dataset['value'];
          if (!row || !id) {
            return;
          }
          drag = { id, el: row, startY: event.clientY, active: false };
          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', endDrag);
          window.addEventListener('pointercancel', endDrag);
        };

        const onKeyDown = (event: KeyboardEvent) => {
          if (current.disabled) {
            return;
          }
          const row = findRow(node, event.target);
          const id = row?.dataset['value'];
          if (!row || !id) {
            return;
          }
          if (event.key === ' ') {
            event.preventDefault();
            if (held === id) {
              held = null;
              Queue.offerUnsafe(queue, IxReorderListState.ixReorderListMessage.Drop({ id }));
            } else {
              held = id;
              Queue.offerUnsafe(queue, IxReorderListState.ixReorderListMessage.Grab({ id }));
            }
            return;
          }
          if (event.key === 'Escape' && held !== null) {
            event.preventDefault();
            held = null;
            Queue.offerUnsafe(queue, IxReorderListState.ixReorderListMessage.Cancel());
            return;
          }
          if (held === id && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            event.preventDefault();
            const delta = event.key === 'ArrowUp' ? -1 : 1;
            Queue.offerUnsafe(
              queue,
              IxReorderListState.ixReorderListMessage.Step({ id, delta, commit: false }),
            );
          }
        };

        node.addEventListener('pointerdown', onPointerDown);
        node.addEventListener('keydown', onKeyDown);

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            node.removeEventListener('pointerdown', onPointerDown);
            node.removeEventListener('keydown', onKeyDown);
            endDrag();
          }),
        );

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            current = next;
            held = next.grabbed;
          }),
        ).pipe(Effect.forkScoped);
      }),
    ),
);
