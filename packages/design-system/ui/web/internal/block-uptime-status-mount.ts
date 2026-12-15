import * as BlockUptimeStatusFormat from '@repo/design-system/ui/block-uptime-status-format';
import * as BlockUptimeStatusState from '@repo/design-system/ui/block-uptime-status-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

function parseHit(target: EventTarget | null, root: HTMLElement) {
  const el = target instanceof Element ? target.closest('[data-hit]') : null;
  const hit = el instanceof HTMLElement && root.contains(el) ? el.dataset['hit'] : undefined;
  if (hit === undefined || !hit.startsWith('b:')) {
    return;
  }
  const [, service, day] = hit.split(':');
  if (service === undefined || day === undefined) {
    return;
  }
  return { service: Number(service), day: Number(day) };
}

/** Tracks pointer hover and clicks across the five 90-day daily status strips. */
export const uptimeBarTrack = Mount.makeStream(
  'BlockUptimeBarTrack',
  { args: { on: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof BlockUptimeStatusState.BlockUptimeStatusMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        let lastKey = '';

        const onMove = (event: PointerEvent) => {
          const hit = parseHit(event.target, node);
          const nextKey = hit === undefined ? '' : `${hit.service}:${hit.day}`;
          if (nextKey === lastKey) {
            return;
          }
          lastKey = nextKey;
          Queue.offerUnsafe(
            queue,
            hit === undefined
              ? BlockUptimeStatusState.BlockUptimeStatusMessage.BarHovered({ service: -1, day: -1 })
              : BlockUptimeStatusState.BlockUptimeStatusMessage.BarHovered(hit),
          );
        };
        const onLeave = () => {
          if (lastKey !== '') {
            lastKey = '';
            Queue.offerUnsafe(
              queue,
              BlockUptimeStatusState.BlockUptimeStatusMessage.BarHovered({ service: -1, day: -1 }),
            );
          }
        };
        const onClick = (event: MouseEvent) => {
          const hit = parseHit(event.target, node);
          if (hit !== undefined) {
            Queue.offerUnsafe(
              queue,
              BlockUptimeStatusState.BlockUptimeStatusMessage.BarClicked(hit),
            );
          }
        };

        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerdown', onMove, listen);
        node.addEventListener('pointerleave', onLeave, listen);
        node.addEventListener('click', onClick, listen);

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runDrain(changes);
      }),
    ),
);

/** Tracks pointer hover across the 24-hour response time chart. */
export const uptimeChartTrack = Mount.makeStream(
  'BlockUptimeChartTrack',
  { args: { points: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockUptimeStatusState.BlockUptimeStatusMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        let last = -1;
        let { points } = first;

        const onMove = (event: PointerEvent) => {
          const box = node.getBoundingClientRect();
          if (box.width <= 0) {
            return;
          }
          const x = BlockUptimeStatusFormat.clamp(event.clientX - box.left, 0, box.width);
          const index = BlockUptimeStatusFormat.clamp(
            Math.round((x / box.width) * (points - 1)),
            0,
            points - 1,
          );
          if (index !== last) {
            last = index;
            Queue.offerUnsafe(
              queue,
              BlockUptimeStatusState.BlockUptimeStatusMessage.ChartHovered({ index }),
            );
          }
        };
        const onLeave = () => {
          if (last !== -1) {
            last = -1;
            Queue.offerUnsafe(
              queue,
              BlockUptimeStatusState.BlockUptimeStatusMessage.ChartHovered({ index: -1 }),
            );
          }
        };

        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerdown', onMove, listen);
        node.addEventListener('pointerleave', onLeave, listen);

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            ({ points } = next);
          }),
        );
      }),
    ),
);

/** Moves keyboard focus onto the element whenever `seq` becomes positive or increments. */
export const uptimeFocusOn = Mount.make(
  'BlockUptimeFocusOn',
  { args: { seq: Schema.Number } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      if (first.seq > 0) {
        node.focus({ preventScroll: true });
      }
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq > 0) {
            node.focus({ preventScroll: true });
          }
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);
