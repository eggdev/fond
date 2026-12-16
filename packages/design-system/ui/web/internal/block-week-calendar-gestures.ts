import * as BlockWeekCalendarData from '@repo/design-system/ui/block-week-calendar-data';
import * as BlockWeekCalendarState from '@repo/design-system/ui/block-week-calendar-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

type EventOrigin = {
  readonly id: string;
  readonly day: number;
  readonly start: number;
  readonly end: number;
};

const eventData = (el: HTMLElement): EventOrigin => ({
  id: el.dataset['event'] ?? '',
  day: Number(el.dataset['day']),
  start: Number(el.dataset['start']),
  end: Number(el.dataset['end']),
});

type Gesture =
  | {
      readonly kind: 'draw';
      readonly day: number;
      readonly anchor: number;
      start: number;
      end: number;
    }
  | {
      readonly kind: 'move';
      readonly origin: EventOrigin;
      readonly grab: number;
      readonly x: number;
      readonly y: number;
      active: boolean;
      day: number;
      start: number;
    }
  | { readonly kind: 'resize'; readonly origin: EventOrigin; end: number; active: boolean };

function handleEventKey(
  event: KeyboardEvent,
  ev: HTMLElement,
  firstDay: number,
  lastDay: number,
  emit: (message: typeof BlockWeekCalendarState.BlockWeekCalendarMessage.Type) => void,
  refocus: (id: string) => void,
) {
  if (!event.altKey || !event.key.startsWith('Arrow')) {
    return;
  }
  event.preventDefault();
  const d = eventData(ev);
  const length = d.end - d.start;
  if (event.shiftKey) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const end = BlockWeekCalendarData.clamp(
        d.end +
          (event.key === 'ArrowDown' ? BlockWeekCalendarData.STEP : -BlockWeekCalendarData.STEP),
        d.start + BlockWeekCalendarData.STEP,
        BlockWeekCalendarData.GRID_END,
      );
      emit(BlockWeekCalendarState.BlockWeekCalendarMessage.Resized({ id: d.id, end, final: true }));
      refocus(d.id);
    }
    return;
  }
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    const start = BlockWeekCalendarData.clamp(
      d.start +
        (event.key === 'ArrowDown' ? BlockWeekCalendarData.STEP : -BlockWeekCalendarData.STEP),
      BlockWeekCalendarData.GRID_START,
      BlockWeekCalendarData.GRID_END - length,
    );
    emit(
      BlockWeekCalendarState.BlockWeekCalendarMessage.Moved({
        id: d.id,
        day: d.day,
        start,
        final: true,
      }),
    );
  } else {
    const day = BlockWeekCalendarData.clamp(
      d.day + (event.key === 'ArrowRight' ? 1 : -1),
      firstDay,
      lastDay,
    );
    emit(
      BlockWeekCalendarState.BlockWeekCalendarMessage.Moved({
        id: d.id,
        day,
        start: d.start,
        final: true,
      }),
    );
  }
  refocus(d.id);
}

const GRID_KEYS: Readonly<globalThis.Record<string, string>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  t: 'today',
  T: 'today',
  n: 'new',
  N: 'new',
};

/**
 * Pointer and keyboard gestures on the week calendar grid: drag to draw a
 * draft, drag a visit to move it, drag its bottom edge to stretch it, or use
 * Alt+Arrow / Shift+Alt+Arrow / navigation keys.
 */
export const GridGestures = Mount.makeStream(
  'WeekCalendarGestures',
  { args: { view: Schema.String } },
  (node: HTMLElement) =>
    Stream.callback<typeof BlockWeekCalendarState.BlockWeekCalendarMessage.Type>((queue) => {
      const emit = (message: typeof BlockWeekCalendarState.BlockWeekCalendarMessage.Type) => {
        Queue.offerUnsafe(queue, message);
      };
      return Effect.acquireRelease(
        Effect.sync(() => {
          const body = () => node.querySelector<HTMLElement>('[data-grid-body]');
          const columns = () => [...node.querySelectorAll<HTMLElement>('[data-day-col]')];
          const dayAt = (x: number) => {
            const cols = columns();
            let best = cols[0];
            for (const col of cols) {
              if (x >= col.getBoundingClientRect().left) {
                best = col;
              }
            }
            return Number(best?.dataset['day'] ?? 0);
          };
          const minutesAt = (y: number) => {
            const r = body()?.getBoundingClientRect();
            return r === undefined
              ? BlockWeekCalendarData.GRID_START
              : BlockWeekCalendarData.GRID_START +
                  ((y - r.top) / BlockWeekCalendarData.HOUR_PX) * 60;
          };
          const firstDay = () => Number(body()?.dataset['firstDay'] ?? 0);
          const lastDay = () => Number(body()?.dataset['lastDay'] ?? 0);
          const refocus = (id: string) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                node.querySelector<HTMLElement>(`[data-event="${CSS.escape(id)}"]`)?.focus(),
              ),
            );

          let gesture: Gesture | null = null;
          let capture: number | null = null;
          let escapeAbort: AbortController | null = null;

          const stop = () => {
            if (capture !== null && node.hasPointerCapture(capture)) {
              node.releasePointerCapture(capture);
            }
            capture = null;
            gesture = null;
            escapeAbort?.abort();
            escapeAbort = null;
          };

          const cancelGesture = () => {
            const g = gesture;
            if (g === null) {
              return;
            }
            stop();
            if (g.kind === 'draw') {
              emit(BlockWeekCalendarState.BlockWeekCalendarMessage.DrawCancelled());
            } else if (g.kind === 'move') {
              emit(
                BlockWeekCalendarState.BlockWeekCalendarMessage.Moved({
                  id: g.origin.id,
                  day: g.origin.day,
                  start: g.origin.start,
                  final: false,
                }),
              );
            } else {
              emit(
                BlockWeekCalendarState.BlockWeekCalendarMessage.Resized({
                  id: g.origin.id,
                  end: g.origin.end,
                  final: false,
                }),
              );
            }
          };

          const onEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
              cancelGesture();
            }
          };

          const onPointerDown = (event: PointerEvent) => {
            if (event.button !== 0 || gesture !== null) {
              return;
            }
            const target = event.target instanceof Element ? event.target : null;
            if (target === null) {
              return;
            }
            const ev = target.closest<HTMLElement>('[data-event]');
            if (ev !== null) {
              const origin = eventData(ev);
              const isResize = target.closest('[data-resize]') !== null;
              gesture = isResize
                ? { kind: 'resize', origin, end: origin.end, active: false }
                : {
                    kind: 'move',
                    origin,
                    grab: minutesAt(event.clientY) - origin.start,
                    x: event.clientX,
                    y: event.clientY,
                    active: false,
                    day: origin.day,
                    start: origin.start,
                  };
            } else if (target.closest('[data-day-col]') !== null && event.pointerType === 'mouse') {
              const day = dayAt(event.clientX);
              const anchor = BlockWeekCalendarData.clamp(
                BlockWeekCalendarData.snap(minutesAt(event.clientY)),
                BlockWeekCalendarData.GRID_START,
                BlockWeekCalendarData.GRID_END - BlockWeekCalendarData.STEP,
              );
              gesture = { kind: 'draw', day, anchor, start: anchor, end: anchor };
              event.preventDefault();
              node.focus({ preventScroll: true });
            } else {
              return;
            }
            capture = event.pointerId;
            node.setPointerCapture(event.pointerId);
            escapeAbort = new AbortController();
            node.ownerDocument.addEventListener('keydown', onEscape, {
              signal: escapeAbort.signal,
            });
          };

          const onPointerMove = (event: PointerEvent) => {
            const g = gesture;
            if (g === null) {
              return;
            }
            if (g.kind === 'draw') {
              const cur = BlockWeekCalendarData.clamp(
                BlockWeekCalendarData.snap(minutesAt(event.clientY)),
                BlockWeekCalendarData.GRID_START,
                BlockWeekCalendarData.GRID_END,
              );
              const start = Math.min(g.anchor, cur);
              const end = Math.max(g.anchor, cur);
              if (start === g.start && end === g.end) {
                return;
              }
              g.start = start;
              g.end = end;
              emit(
                BlockWeekCalendarState.BlockWeekCalendarMessage.Drew({
                  day: g.day,
                  start,
                  end: Math.max(end, start + BlockWeekCalendarData.STEP),
                  final: false,
                }),
              );
            } else if (g.kind === 'move') {
              if (!g.active && Math.hypot(event.clientX - g.x, event.clientY - g.y) < 4) {
                return;
              }
              const length = g.origin.end - g.origin.start;
              const start = BlockWeekCalendarData.clamp(
                BlockWeekCalendarData.snap(minutesAt(event.clientY) - g.grab),
                BlockWeekCalendarData.GRID_START,
                BlockWeekCalendarData.GRID_END - length,
              );
              const day = BlockWeekCalendarData.clamp(dayAt(event.clientX), firstDay(), lastDay());
              if (g.active && start === g.start && day === g.day) {
                return;
              }
              g.active = true;
              g.start = start;
              g.day = day;
              emit(
                BlockWeekCalendarState.BlockWeekCalendarMessage.Moved({
                  id: g.origin.id,
                  day,
                  start,
                  final: false,
                }),
              );
            } else {
              const end = BlockWeekCalendarData.clamp(
                BlockWeekCalendarData.snap(minutesAt(event.clientY)),
                g.origin.start + BlockWeekCalendarData.STEP,
                BlockWeekCalendarData.GRID_END,
              );
              if (g.active && end === g.end) {
                return;
              }
              g.active = true;
              g.end = end;
              emit(
                BlockWeekCalendarState.BlockWeekCalendarMessage.Resized({
                  id: g.origin.id,
                  end,
                  final: false,
                }),
              );
            }
          };

          const onPointerUp = () => {
            const g = gesture;
            if (g === null) {
              return;
            }
            stop();
            if (g.kind === 'draw') {
              const { start } = g;
              const end =
                g.end - g.start < BlockWeekCalendarData.STEP
                  ? Math.min(
                      start + BlockWeekCalendarData.DEFAULT_LENGTH,
                      BlockWeekCalendarData.GRID_END,
                    )
                  : g.end;
              emit(
                BlockWeekCalendarState.BlockWeekCalendarMessage.Drew({
                  day: g.day,
                  start: Math.min(start, end - BlockWeekCalendarData.STEP),
                  end,
                  final: true,
                }),
              );
            } else if (g.kind === 'move') {
              if (g.active) {
                emit(
                  BlockWeekCalendarState.BlockWeekCalendarMessage.Moved({
                    id: g.origin.id,
                    day: g.day,
                    start: g.start,
                    final: true,
                  }),
                );
                refocus(g.origin.id);
              }
            } else if (g.active) {
              emit(
                BlockWeekCalendarState.BlockWeekCalendarMessage.Resized({
                  id: g.origin.id,
                  end: g.end,
                  final: true,
                }),
              );
              refocus(g.origin.id);
            }
          };

          const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (target === null) {
              return;
            }
            const ev = target.closest<HTMLElement>('[data-event]');
            if (ev !== null) {
              handleEventKey(event, ev, firstDay(), lastDay(), emit, refocus);
              return;
            }
            if (target !== node || event.altKey || event.ctrlKey || event.metaKey) {
              return;
            }
            const mapped = GRID_KEYS[event.key];
            if (mapped === undefined) {
              return;
            }
            emit(BlockWeekCalendarState.BlockWeekCalendarMessage.Keyed({ key: mapped }));
            event.preventDefault();
          };

          node.addEventListener('pointerdown', onPointerDown);
          node.addEventListener('pointermove', onPointerMove);
          node.addEventListener('pointerup', onPointerUp);
          node.addEventListener('pointercancel', cancelGesture);
          node.addEventListener('keydown', onKeyDown);

          return () => {
            stop();
            node.removeEventListener('pointerdown', onPointerDown);
            node.removeEventListener('pointermove', onPointerMove);
            node.removeEventListener('pointerup', onPointerUp);
            node.removeEventListener('pointercancel', cancelGesture);
            node.removeEventListener('keydown', onKeyDown);
          };
        }),
        (cleanup) => Effect.sync(cleanup),
      );
    }),
);
