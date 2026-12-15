import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Moves focus to `[data-focus="${target}"]` whenever `seq` increments. */
export const featureVotingFocusMover = Mount.make(
  'BlockFeatureVotingFocusMover',
  { args: { seq: Schema.Number, target: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const focusTarget = (seq: number, target: string) => {
        if (seq === Number(node.dataset['focusSeq'] ?? '0')) {
          return;
        }
        node.dataset['focusSeq'] = String(seq);
        if (target === '') {
          return;
        }
        const el = node.querySelector(`[data-focus="${target}"]`);
        if (el instanceof HTMLElement) {
          el.focus({ preventScroll: true });
        }
      };
      focusTarget(first.seq, first.target);
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => focusTarget(next.seq, next.target)),
      );
    }).pipe(Effect.as(Component.noop)),
);
