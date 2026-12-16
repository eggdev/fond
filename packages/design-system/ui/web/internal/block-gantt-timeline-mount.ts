import * as BlockGanttTimelineData from '@repo/design-system/ui/block-gantt-timeline-data';
import type { GanttDragMode } from '@repo/design-system/ui/block-gantt-timeline-data';
import * as BlockGanttTimelineState from '@repo/design-system/ui/block-gantt-timeline-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

const focusIdOf = (event: FocusEvent) =>
  event.target instanceof HTMLElement ? event.target.dataset['bar'] : undefined;

/** Pointer drags on the bars and their edges, plus Up/Down navigation between bars. */
export const ganttTimelineGestures = Mount.makeStream(
  'BlockGanttTimelineGestures',
  { args: { on: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof BlockGanttTimelineState.BlockGanttTimelineMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        let drag: { readonly x: number; readonly pointerId: number } | null = null;
        const pxPerDay = () =>
          Math.max(1, node.getBoundingClientRect().width) / BlockGanttTimelineData.GANTT_TOTAL_DAYS;

        const down = (event: PointerEvent) => {
          if (event.button !== 0 || !(event.target instanceof Element)) {
            return;
          }
          const bar = event.target.closest('[data-bar]');
          if (!(bar instanceof HTMLElement)) {
            return;
          }
          const barId = bar.dataset['bar'];
          if (barId === undefined) {
            return;
          }
          const handleEl = event.target.closest('[data-handle]');
          const handle = handleEl instanceof HTMLElement ? handleEl.dataset['handle'] : undefined;
          const mode: GanttDragMode = handle === 'start' || handle === 'end' ? handle : 'move';
          drag = { x: event.clientX, pointerId: event.pointerId };
          node.setPointerCapture(event.pointerId);
          Queue.offerUnsafe(
            queue,
            BlockGanttTimelineState.BlockGanttTimelineMessage.DragStarted({ id: barId, mode }),
          );
        };

        const move = (event: PointerEvent) => {
          if (drag !== null) {
            Queue.offerUnsafe(
              queue,
              BlockGanttTimelineState.BlockGanttTimelineMessage.DragMoved({
                days: (event.clientX - drag.x) / pxPerDay(),
              }),
            );
          }
        };

        const finish =
          (message: typeof BlockGanttTimelineState.BlockGanttTimelineMessage.Type) =>
          (event: PointerEvent) => {
            if (drag === null) {
              return;
            }
            if (node.hasPointerCapture(event.pointerId)) {
              node.releasePointerCapture(event.pointerId);
            }
            drag = null;
            Queue.offerUnsafe(queue, message);
          };

        const onKey = (event: KeyboardEvent) => {
          if (!(event.target instanceof HTMLElement)) {
            return;
          }
          if (event.key === 'Escape' && drag !== null) {
            drag = null;
            Queue.offerUnsafe(
              queue,
              BlockGanttTimelineState.BlockGanttTimelineMessage.DragCancelled(),
            );
            return;
          }
          if ((event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || event.altKey) {
            return;
          }
          const bar = event.target.closest('[data-bar]');
          if (!(bar instanceof HTMLElement)) {
            return;
          }
          const bars = [...node.querySelectorAll('[data-bar]')].filter(
            (el): el is HTMLElement => el instanceof HTMLElement,
          );
          const next = bars[bars.indexOf(bar) + (event.key === 'ArrowDown' ? 1 : -1)];
          event.preventDefault();
          next?.focus();
        };

        node.addEventListener('pointerdown', down, listen);
        node.addEventListener('pointermove', move, listen);
        node.addEventListener(
          'pointerup',
          finish(BlockGanttTimelineState.BlockGanttTimelineMessage.DragEnded()),
          listen,
        );
        node.addEventListener(
          'pointercancel',
          finish(BlockGanttTimelineState.BlockGanttTimelineMessage.DragCancelled()),
          listen,
        );
        node.addEventListener('keydown', onKey, listen);
        node.addEventListener(
          'focusin',
          (event: FocusEvent) => {
            const id = focusIdOf(event);
            if (id !== undefined) {
              Queue.offerUnsafe(
                queue,
                BlockGanttTimelineState.BlockGanttTimelineMessage.Focused({ id }),
              );
            }
          },
          listen,
        );

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runDrain(changes);
      }),
    ),
);

/** Scrolls the chart so today sits a third of the way in whenever `seq` increments. */
export const ganttScrollToToday = Mount.make(
  'BlockGanttScrollToToday',
  { args: { seq: Schema.Number, today: Schema.Number } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const scroll = (seq: number, today: number) => {
        if (seq === Number(node.dataset['scrollSeq'] ?? '0')) {
          return;
        }
        node.dataset['scrollSeq'] = String(seq);
        const root = Number(getComputedStyle(document.documentElement).fontSize) || 16;
        node.scrollTo({
          left: Math.max(0, today * root - node.clientWidth * 0.366),
          behavior: 'smooth',
        });
      };
      scroll(first.seq, first.today);
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => scroll(next.seq, next.today)));
    }).pipe(Effect.as(Component.noop)),
);
