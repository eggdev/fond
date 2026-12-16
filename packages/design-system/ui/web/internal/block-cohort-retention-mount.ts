import * as BlockCohortRetentionData from '@repo/design-system/ui/block-cohort-retention-data';
import * as BlockCohortRetentionState from '@repo/design-system/ui/block-cohort-retention-state';
import { Effect, Match, Option, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Arrow-key navigation across the cohort retention triangle grid. */
export const cohortGridKeys = Mount.makeStream(
  'BlockCohortGridKeys',
  { args: { months: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockCohortRetentionState.BlockCohortRetentionMessage.Type>(() =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const root: HTMLElement = node;
        const cell = (r: number, c: number) =>
          root.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`);
        let { months } = first;
        const lastCol = (r: number) => {
          let c = months - 1;
          while (c > 0 && cell(r, c) === null) {
            c--;
          }
          return c;
        };
        const onKey = (event: KeyboardEvent) => {
          const target =
            event.target instanceof Element ? event.target.closest<HTMLElement>('[data-r]') : null;
          if (target === null) {
            return;
          }
          const r = Number(target.dataset['r']);
          const c = Number(target.dataset['c']);
          const next = Match.value(event.key).pipe(
            Match.when('ArrowRight', () => cell(r, c + 1)),
            Match.when('ArrowLeft', () => cell(r, c - 1)),
            Match.when('ArrowDown', () => cell(r + 1, Math.min(c, lastCol(r + 1)))),
            Match.when('ArrowUp', () => cell(r - 1, c)),
            Match.when('Home', () => cell(r, 0)),
            Match.when('End', () => cell(r, lastCol(r))),
            Match.option,
          );
          if (Option.isNone(next)) {
            return;
          }
          event.preventDefault();
          next.value?.focus();
        };
        yield* Effect.acquireRelease(
          Effect.sync(() => root.addEventListener('keydown', onKey)),
          () => Effect.sync(() => root.removeEventListener('keydown', onKey)),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            ({ months } = next);
          }),
        );
      }),
    ),
);

/** Pointer hover across the cohort retention curves plot. */
export const cohortCurveHover = Mount.makeStream(
  'BlockCohortCurveHover',
  { args: { geo: Schema.Array(Schema.Array(Schema.Number)) } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockCohortRetentionState.BlockCohortRetentionMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const root: HTMLElement = node;
        let { geo } = first;
        const onMove = (event: PointerEvent) => {
          const box = root.getBoundingClientRect();
          if (box.width <= 0 || box.height <= 0) {
            return;
          }
          const fx = BlockCohortRetentionData.clamp((event.clientX - box.left) / box.width, 0, 1);
          const fy = (event.clientY - box.top) / box.height;
          const last = Math.max(1, ...geo.map((row) => row.length)) - 1;
          const month = BlockCohortRetentionData.clamp(Math.round(fx * last), 0, last);
          let best = -1;
          let gap = Infinity;
          for (const [i, row] of geo.entries()) {
            const y = row[month];
            if (y === undefined) {
              continue;
            }
            const d = Math.abs(y - fy);
            if (d < gap) {
              gap = d;
              best = i;
            }
          }
          if (best >= 0) {
            Queue.offerUnsafe(
              queue,
              BlockCohortRetentionState.BlockCohortRetentionMessage.CurveFocus({
                cohort: best,
                month,
              }),
            );
          }
        };
        const onLeave = () => {
          if (geo.length > 0) {
            Queue.offerUnsafe(
              queue,
              BlockCohortRetentionState.BlockCohortRetentionMessage.CurveLeft(),
            );
          }
        };
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener('pointermove', onMove);
            root.addEventListener('pointerleave', onLeave);
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener('pointermove', onMove);
              root.removeEventListener('pointerleave', onLeave);
            }),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            ({ geo } = next);
          }),
        );
      }),
    ),
);
