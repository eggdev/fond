import * as BlockPivotBuilderState from '@repo/design-system/ui/block-pivot-builder-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

function triggerCsvDownload(seq: number, name: string, text: string) {
  if (seq <= 0 || typeof document === 'undefined') {
    return;
  }
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Tracks pointer drag of field chips across the pool and the four pivot zones. */
export const pivotDragMount = Mount.makeStream(
  'BlockPivotBuilderDrag',
  { args: { on: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof BlockPivotBuilderState.BlockPivotBuilderMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        let field = '';
        let chip: HTMLElement | null = null;
        let startX = 0;
        let startY = 0;
        let offsetX = 0;
        let offsetY = 0;
        let dragging = false;
        let ghost: HTMLElement | null = null;
        let lastKey = '';
        let target: { zone: string; index: number } = { zone: '', index: 0 };

        const aim = (e: PointerEvent) => {
          const hit = document.elementFromPoint(e.clientX, e.clientY);
          const zoneEl = hit instanceof Element ? hit.closest('[data-zone]') : null;
          if (!(zoneEl instanceof HTMLElement) || !node.contains(zoneEl)) {
            return { zone: '', index: 0 };
          }
          const zone = zoneEl.dataset['zone'] ?? '';
          if (zone === 'pool') {
            return { zone, index: 0 };
          }
          const chips = [...zoneEl.querySelectorAll('[data-field]')].filter(
            (c): c is HTMLElement => c instanceof HTMLElement && c.dataset['field'] !== field,
          );
          let index = 0;
          for (const c of chips) {
            const r = c.getBoundingClientRect();
            if (e.clientY > r.bottom || (e.clientY >= r.top && e.clientX > r.left + r.width / 2)) {
              index++;
            }
          }
          return { zone, index };
        };

        const report = () => {
          const key = `${field}|${target.zone}|${target.index}`;
          if (key === lastKey) {
            return;
          }
          lastKey = key;
          Queue.offerUnsafe(
            queue,
            BlockPivotBuilderState.BlockPivotBuilderMessage.DragMoved({
              field,
              zone: target.zone,
              index: target.index,
            }),
          );
        };

        const cleanupListeners = (
          onMove: (e: PointerEvent) => void,
          onUp: (e: PointerEvent) => void,
          onCancel: () => void,
          onKey: (e: KeyboardEvent) => void,
        ) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('keydown', onKey, true);
          ghost?.remove();
          ghost = null;
          dragging = false;
          field = '';
          chip = null;
          lastKey = '';
        };

        const move = (e: PointerEvent) => {
          if (!dragging) {
            if (Math.hypot(e.clientX - startX, e.clientY - startY) < 5 || chip === null) {
              return;
            }
            dragging = true;
            const box = chip.getBoundingClientRect();
            offsetX = startX - box.left;
            offsetY = startY - box.top;
            const cloned = chip.cloneNode(true);
            if (cloned instanceof HTMLElement) {
              ghost = cloned;
              delete ghost.dataset['field'];
              ghost.setAttribute('aria-hidden', 'true');
              ghost.dataset['pivotGhost'] = '';
              Object.assign(ghost.style, {
                position: 'fixed',
                left: '0',
                top: '0',
                width: `${box.width}px`,
                zIndex: '80',
                pointerEvents: 'none',
                opacity: '0.95',
                boxShadow: '0 0.5rem 1.5rem -0.25rem rgb(0 0 0 / 0.5)',
              });
              document.body.append(ghost);
            }
          }
          if (ghost !== null) {
            ghost.style.transform = `translate(${e.clientX - offsetX}px, ${e.clientY - offsetY}px)`;
          }
          target = aim(e);
          report();
        };

        let finishCurrent = () => {
          ghost?.remove();
          ghost = null;
        };

        const up = (e: PointerEvent) => {
          const wasDragging = dragging;
          const dropped = wasDragging ? aim(e) : target;
          const f = field;
          finishCurrent();
          if (!wasDragging) {
            return;
          }
          if (dropped.zone === '') {
            Queue.offerUnsafe(queue, BlockPivotBuilderState.BlockPivotBuilderMessage.DragEnded());
          } else {
            Queue.offerUnsafe(
              queue,
              BlockPivotBuilderState.BlockPivotBuilderMessage.Dropped({
                field: f,
                zone: dropped.zone,
                index: dropped.index,
              }),
            );
          }
        };

        const cancel = () => {
          const was = dragging;
          finishCurrent();
          if (was) {
            Queue.offerUnsafe(queue, BlockPivotBuilderState.BlockPivotBuilderMessage.DragEnded());
          }
        };

        const onKey = (e: KeyboardEvent) => {
          if (e.key !== 'Escape') {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          cancel();
        };

        finishCurrent = () => {
          cleanupListeners(move, up, cancel, onKey);
        };

        const down = (e: PointerEvent) => {
          if (e.button !== 0 || !(e.target instanceof Element)) {
            return;
          }
          if (e.target.closest('button') !== null) {
            return;
          }
          const el = e.target.closest('[data-field]');
          if (!(el instanceof HTMLElement) || !node.contains(el)) {
            return;
          }
          field = el.dataset['field'] ?? '';
          chip = el;
          startX = e.clientX;
          startY = e.clientY;
          dragging = false;
          target = { zone: '', index: 0 };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
          window.addEventListener('pointercancel', cancel);
          window.addEventListener('keydown', onKey, true);
        };

        node.addEventListener('pointerdown', down, { signal: abort.signal });
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            abort.abort();
            finishCurrent();
          }),
        );
        yield* Stream.runDrain(changes);
      }),
    ),
);

/** Focuses the first button inside the chip when its focus sequence increments. */
export const pivotFocusChildMount = Mount.make(
  'BlockPivotBuilderFocusChild',
  { args: { seq: Schema.Number } },
  (node: unknown, first) =>
    Effect.sync(() => {
      if (first.seq > 0 && node instanceof HTMLElement) {
        const btn = node.querySelector('button');
        if (btn instanceof HTMLElement) {
          btn.focus({ preventScroll: true });
        }
      }
    }).pipe(Effect.as(Component.noop)),
);

/** Triggers a CSV download when `seq` increments above 0. */
export const pivotDownloadMount = Mount.make(
  'BlockPivotBuilderDownload',
  { args: { seq: Schema.Number, name: Schema.String, text: Schema.String } },
  (_node: unknown, first, changes) =>
    Effect.gen(function* () {
      let lastSeq = first.seq;
      if (first.seq > 0) {
        triggerCsvDownload(first.seq, first.name, first.text);
      }
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq > lastSeq) {
            lastSeq = next.seq;
            triggerCsvDownload(next.seq, next.name, next.text);
          }
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);
