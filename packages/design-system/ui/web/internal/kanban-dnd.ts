import * as KanbanState from '@repo/design-system/ui/kanban-state';
import type { KanbanMessage } from '@repo/design-system/ui/kanban-state';
import { Effect, Match, Option, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function findCardElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  if (target.closest('button, a, input, textarea, select')) {
    return null;
  }
  const card = target.closest('[data-slot="kanban-item"]');
  return card instanceof HTMLElement ? card : null;
}

function hitColumn(root: HTMLElement, x: number, y: number): { id: string; index: number } | null {
  const columns = [...root.querySelectorAll<HTMLElement>('[data-slot="kanban-column"]')];
  let bestCol: HTMLElement | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const col of columns) {
    if (col.dataset['disabled'] === 'true') {
      continue;
    }
    const rect = col.getBoundingClientRect();
    const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    if (inside) {
      bestCol = col;
      break;
    }
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist < bestDist) {
      bestDist = dist;
      bestCol = col;
    }
  }

  if (!bestCol) {
    return null;
  }
  const colId = bestCol.dataset['value'];
  if (!colId) {
    return null;
  }

  const cards = [...bestCol.querySelectorAll<HTMLElement>('[data-slot="kanban-item"]')];
  let index = cards.length;
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card) {
      continue;
    }
    const rect = card.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) {
      index = i;
      break;
    }
  }
  return { id: colId, index };
}

function clearTransform(el: HTMLElement) {
  el.style.transform = '';
  el.style.zIndex = '';
}

function keyDirection(key: string): 'up' | 'down' | 'left' | 'right' | undefined {
  return Match.value(key).pipe(
    Match.withReturnType<'up' | 'down' | 'left' | 'right'>(),
    Match.when('ArrowUp', () => 'up'),
    Match.when('ArrowDown', () => 'down'),
    Match.when('ArrowLeft', () => 'left'),
    Match.when('ArrowRight', () => 'right'),
    Match.option,
    Option.getOrUndefined,
  );
}

const cardsOf = (column: Element) => [
  ...column.querySelectorAll<HTMLElement>('[data-slot="kanban-item"]'),
];

/** Moves focus to the card next to `card`: in its column, or in the column beside it. */
function focusNeighbour(
  root: HTMLElement,
  card: HTMLElement,
  direction: 'up' | 'down' | 'left' | 'right',
) {
  const column = card.closest('[data-slot="kanban-column"]');
  if (!column) {
    return;
  }
  const index = cardsOf(column).indexOf(card);
  if (direction === 'up' || direction === 'down') {
    cardsOf(column)[index + (direction === 'up' ? -1 : 1)]?.focus();
    return;
  }
  const columns = [...root.querySelectorAll('[data-slot="kanban-column"]')];
  const step = direction === 'left' ? -1 : 1;
  for (let at = columns.indexOf(column) + step; at >= 0 && at < columns.length; at += step) {
    const next = columns[at];
    const cards = next ? cardsOf(next) : [];
    const target = cards[Math.min(index, cards.length - 1)];
    if (target) {
      target.focus();
      return;
    }
  }
}

export const kanbanDnd = Mount.makeStream(
  'KanbanDnd',
  {
    args: {
      disabled: Schema.Boolean,
      grabbedId: Schema.NullOr(Schema.String),
    },
  },
  (node: unknown, args, changes) =>
    Stream.callback<KanbanMessage>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let current = args;
        let heldId = args.grabbedId;
        let drag: {
          readonly itemId: string;
          readonly el: HTMLElement;
          readonly startX: number;
          readonly startY: number;
          active: boolean;
          lastOver: string | null;
        } | null = null;

        const onPointerMove = (event: PointerEvent) => {
          if (!drag) {
            return;
          }
          const dx = event.clientX - drag.startX;
          const dy = event.clientY - drag.startY;
          if (!drag.active) {
            if (Math.hypot(dx, dy) < 6) {
              return;
            }
            drag.active = true;
            Queue.offerUnsafe(queue, KanbanState.kanbanMessage.DragStart({ itemId: drag.itemId }));
          }
          if (!isReducedMotion()) {
            drag.el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
            drag.el.style.zIndex = '20';
          }
          const hit = hitColumn(node, event.clientX, event.clientY);
          const overId = hit?.id ?? null;
          if (overId !== drag.lastOver) {
            drag.lastOver = overId;
            Queue.offerUnsafe(queue, KanbanState.kanbanMessage.DragOver({ columnId: overId }));
          }
        };

        const onPointerEnd = (event: PointerEvent | null) => {
          if (!drag) {
            return;
          }
          const finished = drag;
          drag = null;
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerEnd);
          window.removeEventListener('pointercancel', onPointerEnd);
          clearTransform(finished.el);
          if (!finished.active) {
            return;
          }
          if (event && event.type === 'pointerup') {
            const hit = hitColumn(node, event.clientX, event.clientY);
            if (hit) {
              Queue.offerUnsafe(
                queue,
                KanbanState.kanbanMessage.MoveCard({
                  itemId: finished.itemId,
                  toColumnId: hit.id,
                  toIndex: hit.index,
                }),
              );
            }
          }
          Queue.offerUnsafe(queue, KanbanState.kanbanMessage.DragEnd());
        };

        // A keyboard move to another column draws a new card element, so focus
        // follows the card the keys moved until the pointer takes over.
        let keepFocus: string | null = null;
        const observer = new MutationObserver(() => {
          if (keepFocus === null || node.contains(document.activeElement)) {
            return;
          }
          const card = [...node.querySelectorAll<HTMLElement>('[data-slot="kanban-item"]')].find(
            (el) => el.dataset['value'] === keepFocus,
          );
          card?.focus();
        });
        observer.observe(node, { childList: true, subtree: true });

        // A move button pressed from the keyboard (no pointer, so `detail` is 0) keeps focus on its card.
        const onClick = (event: MouseEvent) => {
          const button = event.target instanceof Element ? event.target.closest('button') : null;
          const card = button?.closest<HTMLElement>('[data-slot="kanban-item"]');
          if (event.detail === 0 && card?.dataset['value']) {
            keepFocus = card.dataset['value'];
          }
        };

        // Focus that leaves for another element ends it; a removed card has no related target.
        const onFocusOut = (event: FocusEvent) => {
          if (event.relatedTarget instanceof Node && !node.contains(event.relatedTarget)) {
            keepFocus = null;
          }
        };

        const onPointerDown = (event: PointerEvent) => {
          keepFocus = null;
          if (current.disabled || event.button !== 0 || drag !== null) {
            return;
          }
          const card = findCardElement(event.target);
          const itemId = card?.dataset['value'];
          if (!card || !itemId || card.dataset['disabled'] === 'true') {
            return;
          }
          drag = {
            itemId,
            el: card,
            startX: event.clientX,
            startY: event.clientY,
            active: false,
            lastOver: null,
          };
          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerEnd);
          window.addEventListener('pointercancel', onPointerEnd);
        };

        const onKeyDown = (event: KeyboardEvent) => {
          const card = findCardElement(event.target);
          const itemId = card?.dataset['value'];
          if (!card || !itemId) {
            return;
          }
          // Arrows walk the cards only from a card itself, so a field inside a card keeps its caret keys.
          const walk = event.target === card ? keyDirection(event.key) : undefined;
          if (walk && heldId === null) {
            event.preventDefault();
            focusNeighbour(node, card, walk);
            return;
          }
          if (current.disabled) {
            return;
          }
          // A held card that turned pending can still be let go.
          if (card.dataset['disabled'] === 'true' && heldId !== itemId) {
            return;
          }
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (heldId === itemId) {
              heldId = null;
              Queue.offerUnsafe(queue, KanbanState.kanbanMessage.Drop());
            } else {
              heldId = itemId;
              Queue.offerUnsafe(queue, KanbanState.kanbanMessage.Grab({ itemId }));
            }
            return;
          }
          if (event.key === 'Escape' && heldId !== null) {
            event.preventDefault();
            heldId = null;
            Queue.offerUnsafe(queue, KanbanState.kanbanMessage.Cancel());
            keepFocus = itemId;
            return;
          }
          const direction = keyDirection(event.key);
          if (direction && heldId === itemId) {
            event.preventDefault();
            Queue.offerUnsafe(queue, KanbanState.kanbanMessage.StepCard({ itemId, direction }));
            keepFocus = itemId;
          }
        };

        node.addEventListener('pointerdown', onPointerDown);
        node.addEventListener('click', onClick);
        node.addEventListener('focusout', onFocusOut);
        node.addEventListener('keydown', onKeyDown);

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            observer.disconnect();
            node.removeEventListener('pointerdown', onPointerDown);
            node.removeEventListener('click', onClick);
            node.removeEventListener('focusout', onFocusOut);
            node.removeEventListener('keydown', onKeyDown);
            onPointerEnd(null);
          }),
        );

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            current = next;
            heldId = next.grabbedId;
          }),
        ).pipe(Effect.forkScoped);
      }),
    ),
);
