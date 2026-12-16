import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Focuses an option card when an arrow key moved the selection to it. */
export const focusOnArrowMount = Mount.make(
  'BlockOnboardingSurveyFocusOnArrow',
  { args: { want: Schema.Boolean, seq: Schema.Number } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let seen = first.seq;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq !== seen && next.want) {
            requestAnimationFrame(() => node.focus());
          }
          seen = next.seq;
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);

/** Keeps keyboard shortcut focus inside the section across step transitions. */
export const keepFocusMount = Mount.make(
  'BlockOnboardingSurveyKeepFocus',
  { args: { at: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let seen = first.at;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.at === seen) {
            return;
          }
          seen = next.at;
          const section = node.closest('section');
          const active = document.activeElement;
          if (
            section instanceof HTMLElement &&
            (active === null || active === document.body || section.contains(active))
          ) {
            requestAnimationFrame(() => {
              const now = document.activeElement;
              if (now === null || now === document.body || section.contains(now)) {
                section.focus({ preventScroll: true });
              }
            });
          }
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);
